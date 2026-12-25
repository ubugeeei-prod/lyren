import os, subprocess, sys, tempfile, shutil, time, collections
lyren = sys.argv[1]
print(os.uname().release)

def writers(fd, rounds):
    bad = collections.Counter()
    for _ in range(rounds):
        os.ftruncate(fd, 0); os.lseek(fd, 0, 0)
        kids = []
        r, w = os.pipe()
        for _ in range(6):
            pid = os.fork()
            if pid == 0:
                os.close(w); os.read(r, 1); os.write(fd, b"value 8\n"); os._exit(0)
            kids.append(pid)
        os.close(r); os.close(w)
        for pid in kids: os.waitpid(pid, 0)
        bad[os.fstat(fd).st_size] += 1
    return dict(bad)

f, name = tempfile.mkstemp()
print("no lyren, regular file, sizes:", writers(f, 5000))
print("no lyren, memfd, sizes:       ", writers(os.memfd_create("out"), 5000))

d = tempfile.mkdtemp()
open(d + "/shared.lyr", "w").write("let main :=\n  | () -> 8\n")
clear = lambda: shutil.rmtree(d + "/.work", ignore_errors=True)
end = time.time() + 100
apart = collections.Counter(); n = 0
while time.time() < end and n < 150:
    clear(); n += 1
    out = [(open(f"{d}/o{i}", "wb"), open(f"{d}/e{i}", "wb")) for i in range(6)]
    ps = [subprocess.Popen([lyren, "exec", "--next", "--native", "shared.lyr"], cwd=d, stdin=subprocess.DEVNULL, stdout=o, stderr=e) for o, e in out]
    codes = [p.wait() for p in ps]
    for o, e in out: o.close(); e.close()
    for i in range(6): apart[(codes[i], open(f"{d}/o{i}", "rb").read(), open(f"{d}/e{i}", "rb").read()[:300])] += 1
print("own files, cold cache:", n, "rounds", dict(apart))
end = time.time() + 100
shared = collections.Counter(); n = 0
while time.time() < end and n < 150:
    clear(); n += 1
    o = os.memfd_create("out"); e = os.memfd_create("err")
    loop = f"for i in 1 2 3 4 5 6; do {lyren} exec --next --native shared.lyr & done; wait"
    subprocess.run(["/bin/sh", "-c", loop], cwd=d, stdin=subprocess.DEVNULL, stdout=o, stderr=e)
    shared[(os.pread(o, 4096, 0), os.pread(e, 600, 0))] += 1
    os.close(o); os.close(e)
print("one memfd, cold cache:", n, "rounds", dict(shared))
