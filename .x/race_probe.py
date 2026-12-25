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
subprocess.run([lyren, "exec", "--next", "--native", "shared.lyr"], cwd=d)
for form in ("memfd", "file"):
    for cold in (0, 1):
        seen = collections.Counter(); end = time.time() + 55; n = 0
        tail = "" if form == "memfd" else " > shared.$i 2>&1"
        after = "" if form == "memfd" else "; cat shared.1 shared.2 shared.3 shared.4 shared.5 shared.6"
        loop = f"for i in 1 2 3 4 5 6; do {lyren} exec --next --native shared.lyr{tail} & done; wait{after}"
        while time.time() < end:
            if cold: clear()
            n += 1
            o = os.memfd_create("out"); e = os.memfd_create("err")
            subprocess.run(["/bin/sh", "-c", loop], cwd=d, stdin=subprocess.DEVNULL, stdout=o, stderr=e)
            seen[(os.pread(o, 4096, 0).replace(b"value 8\n", b"+"), os.pread(e, 600, 0))] += 1
            os.close(o); os.close(e)
        print("case with", form, "cold" if cold else "warm", n, "rounds", dict(seen))
