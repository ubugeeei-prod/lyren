extern "c" fn getchar() c_int;
extern "c" fn putchar(value: c_int) c_int;

pub fn main() !void {
    const input = getchar();
    if (input < 0) return error.NoInput;
    var h: u32 = @intCast(input);
    var n: u32 = 1_000_000;
    while (n != 0) : (n -= 1) {
        h = h *% 1_664_525 +% n +% (h / 65536);
    }
    for (0..4) |_| {
        if (putchar(@intCast(h % 256)) < 0) return error.WriteFailed;
        h /= 256;
    }
}
