"""Exercise the real interactive editor with a deterministic provider stand-in."""
import os
import pty
import select
import time

pid, terminal = pty.fork()
if pid == 0:
    os.execvp("bash", ["bash", "--norc", "-i"])


def send(data):
    os.write(terminal, data)


def expect(token):
    output = b""
    deadline = time.monotonic() + 5
    while token not in output and time.monotonic() < deadline:
        if select.select([terminal], [], [], 0.2)[0]:
            output += os.read(terminal, 8192)
    assert token in output, output


try:
    expect(b"$ " if os.getuid() else b"# ")
    send(b"PS1='READY> '; bind 'set enable-bracketed-paste off'; source shell/term-ai.bash; "
         b"term-ai() { [[ $(cat) != fail ]] || return 1; echo 'echo PORT'; }\n")
    expect(b"READY> ")
    send(b"old\x18y")
    expect(b"AI> ")
    send(b"hello\n")
    expect(b"echo PORT")
    send(b"123\n")
    expect(b"\r\n123PORT\r\n")
    for original, answer in [(b"preserved", b"fail"), (b"cancelled", b"")]:
        send(b"echo " + original + b"\x18y")
        expect(b"AI> ")
        send(answer + b"\n")
        expect(b"READY> echo " + original)
        send(b"\n")
        expect(b"\r\n" + original + b"\r\n")
    print("Interactive Bash checks passed")
finally:
    os.close(terminal)
    os.waitpid(pid, 0)
