# Run a command in a pseudo console, as Windows Terminal does, and show its output.
import sys, time, winpty
sys.stdout.reconfigure(encoding='utf-8')
p = winpty.PtyProcess.spawn(sys.argv[1:], dimensions=(40, 100))
out = ''
end = time.time() + 100
while time.time() < end:
    try: out += p.read(65536)
    except EOFError: break
print('status', p.wait() if not p.isalive() else 'timeout')
text = out.replace('\x1b', '\\e')
print(len(text)); print(text[:3000]); print('.....'); print(text[-3000:])
print(sorted({c for c in out if ord(c) > 126}))
