"""GTK 3 and WebKitGTK 4.1 adapter for a trusted Lyren view executable."""
import argparse
import ctypes as c
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
import subprocess
import threading


def program(binary, request):
    return subprocess.run([binary], input=request, stdout=subprocess.PIPE,
                          timeout=3, check=True).stdout


def decode(data):
    """Read one window and its children without loading GTK."""
    stream = BytesIO(data)

    def read(n):
        value = stream.read(n)
        if len(value) != n:
            raise ValueError("truncated view")
        return value

    def number():
        return int.from_bytes(read(4), "little")

    def string():
        value = read(number()).decode()
        if "\0" in value:
            raise ValueError("NUL in GTK string")
        return value

    def node():
        tag = read(1)
        if tag in (b"R", b"C"):
            gap, children = number(), []
            while data[stream.tell():stream.tell() + 1] != b".":
                children.append(node())
            read(1)
            return tag, gap, children
        if tag == b"I":
            return tag, number(), node()
        if tag == b"+":
            return tag, node()
        if tag == b"B":
            return tag, string(), number(), string()
        if tag in (b"L", b"V"):
            return tag, string()
        raise ValueError("unknown widget")

    if read(1) != b"W":
        raise ValueError("expected window")
    tree = string(), number(), number(), node()
    if stream.read(1):
        raise ValueError("trailing widget")
    return tree


def origin(binary, root):
    # WebKit needs an origin for module scripts, workers and the Wasm tools.
    headers = (root / "_headers").read_text().splitlines()[1:]

    class Local(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.headers.get("Host") != self.server.authority:
                return self.send_error(403)
            target = self.requestline.split()[1].encode("latin-1")
            route = program(binary, b"\x02" + target)
            if not route:
                return self.send_error(404)
            mime, name = route.decode("ascii").split("\n", 1)
            path = (root / name).resolve()
            if root not in path.parents or not path.is_file():
                return self.send_error(404)
            body = path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(body)))
            for line in headers:
                key, value = line.strip().split(": ", 1)
                self.send_header(key, value)
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    http = ThreadingHTTPServer(("127.0.0.1", 0), Local)
    http.authority = "127.0.0.1:" + str(http.server_port)
    threading.Thread(target=http.serve_forever, daemon=True).start()
    return http


# ctypes keeps all pointers opaque. Callback references must live as long
# as the GTK window. No native object or callback is exposed to JavaScript.
P, I, S = c.c_void_p, c.c_int, c.c_char_p
Signal = c.CFUNCTYPE(None, P, P)
Policy = c.CFUNCTYPE(I, P, P, I, P)


def bindings():
    lib = c.CDLL("libwebkit2gtk-4.1.so.0")

    def bind(name, result, *args):
        f = getattr(lib, name)
        f.restype, f.argtypes = result, args

    bind("gtk_init_check", I, P, P)
    bind("gtk_main", None)
    bind("gtk_main_quit", None)
    bind("gtk_window_new", P, I)
    bind("gtk_window_set_title", None, P, S)
    bind("gtk_window_set_default_size", None, P, I, I)
    bind("gtk_box_new", P, I, I)
    bind("gtk_box_pack_start", None, P, P, I, I, I)
    bind("gtk_container_set_border_width", None, P, I)
    bind("gtk_container_add", None, P, P)
    bind("gtk_button_new_with_label", P, S)
    bind("gtk_label_new", P, S)
    bind("gtk_widget_show_all", None, P)
    bind("g_signal_connect_data", c.c_ulong, P, S, P, P, P, I)
    bind("g_object_unref", None, P)
    bind("webkit_web_context_new_ephemeral", P)
    bind("webkit_web_view_new_with_context", P, P)
    bind("webkit_web_view_load_uri", None, P, S)
    bind("webkit_web_view_go_back", None, P)
    bind("webkit_web_view_go_forward", None, P)
    bind("webkit_web_view_reload", None, P)
    bind("webkit_navigation_policy_decision_get_request", P, P)
    bind("webkit_uri_request_get_uri", S, P)
    bind("webkit_policy_decision_ignore", None, P)
    return lib


def show(api, server, tree):
    if not api.gtk_init_check(None, None):
        raise SystemExit("GTK needs a display. Use --check to verify the adapter.")
    title, width, height, root = tree
    window = api.gtk_window_new(0)
    api.gtk_window_set_title(window, title.encode())
    api.gtk_window_set_default_size(window, width, height)
    context = api.webkit_web_context_new_ephemeral()
    view = api.webkit_web_view_new_with_context(context)
    api.g_object_unref(context)
    callbacks = []

    def connect(widget, event, callback):
        callbacks.append(callback)
        api.g_signal_connect_data(widget, event, callback, None, None, 0)

    def navigate(path):
        uri = "http://" + server.authority + path
        api.webkit_web_view_load_uri(view, uri.encode())

    @Policy
    def filter_navigation(_, decision, kind, data):
        if kind == 2:  # response
            return 0
        request = api.webkit_navigation_policy_decision_get_request(decision)
        uri = api.webkit_uri_request_get_uri(request) or b""
        if kind == 0 and uri.startswith(b"http://" + server.authority.encode() + b"/"):
            return 0
        api.webkit_policy_decision_ignore(decision)
        return 1

    def widget(node):
        kind, value, *rest = node
        if kind in (b"C", b"R"):
            box = api.gtk_box_new(kind == b"C", value)
            for child in rest[0]:
                grow = child[0] == b"+"
                item = widget(child[1] if grow else child)
                api.gtk_box_pack_start(box, item, grow, True, 0)
            return box
        if kind == b"I":
            box = api.gtk_box_new(1, 0)
            api.gtk_container_set_border_width(box, value)
            api.gtk_box_pack_start(box, widget(rest[0]), True, True, 0)
            return box
        if kind == b"L":
            return api.gtk_label_new(value.encode())
        if kind == b"B":
            button = api.gtk_button_new_with_label(value.encode())
            action, path = rest
            commands = (lambda _: navigate(path), api.webkit_web_view_go_back,
                        api.webkit_web_view_go_forward, api.webkit_web_view_reload)
            connect(button, b"clicked", Signal(lambda *_: commands[action](view)))
            return button
        if kind == b"V":
            navigate(value)
            return view
        raise ValueError("invalid widget position")

    connect(view, b"decide-policy", filter_navigation)
    connect(window, b"destroy", Signal(lambda *_: api.gtk_main_quit()))
    api.gtk_container_add(window, widget(root))
    api.gtk_widget_show_all(window)
    api.gtk_main()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    parser.add_argument("public", type=Path)
    parser.add_argument("--ja", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    binary = args.binary.resolve()
    tree = decode(program(binary, bytes([args.ja])))
    api = bindings()
    with origin(binary, args.public.resolve()) as server:
        try:
            if args.check:
                from http.client import HTTPConnection
                client = HTTPConnection(server.authority, timeout=5)
                client.request("GET", "/ja/" if args.ja else "/")
                response = client.getresponse()
                if response.status != 200 or b"<html" not in response.read():
                    raise SystemExit("missing homepage")
                client.close()
                print(f"{tree[0]} {tree[1]}x{tree[2]}: tree, HTTP and GTK/WebKit symbols OK")
            else:
                show(api, server, tree)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
