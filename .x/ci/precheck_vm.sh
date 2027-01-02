#!/usr/bin/env bash
# The kernel and userspace are immutable. Each run appends only its own
# inputs to a private initramfs. No external network, shared directory or disk.
set -euo pipefail
repo=$1
suites=$2
recipe=$repo/.x/ci/precheck.Dockerfile
key=$(git -C "$repo" hash-object "$recipe")
vm=$repo/.work/precheck-linux-$key
if [[ ! -s $vm/guest.cpio || ! -s $vm/vmlinuz ]]; then
    echo 'precheck: building Linux guest with Docker'
    docker build --platform linux/amd64 --target guest \
        --output type=local,dest=system - < "$recipe"
    mkdir -p "$vm"
    mv system/vmlinuz system/guest.cpio "$vm/"
fi

cat > init <<'INIT'
#!/bin/bash
mkdir -p /dev /sys /proc
mount -t devtmpfs devtmpfs /dev
exec </dev/console >/dev/console 2>&1
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
export HOME=/root LC_ALL=C
finish() {
    echo "precheck exit $?"
    echo b > /proc/sysrq-trigger
}
set -e
mount -t proc proc /proc
trap finish EXIT
mount -t sysfs sysfs /sys
# The worker tests connect to a server inside this guest.
ip link set dev lo up
mkdir -p /dev/shm /dev/pts
mount -t devpts devpts /dev/pts
mount -t tmpfs tmpfs /dev/shm
mv /*.tar /plan /suites /work/
cd /work
tar xf tree.tar
rm tree.tar
bash tree/.x/ci/precheck_linux.sh "$(cat suites)"
INIT
chmod 700 init
printf '%s\n' "$suites" > suites
cp "$vm/guest.cpio" guest
printf '%s\n' init plan suites ./*.tar | cpio -o -H newc >> guest
echo 'precheck: booting Linux x86-64'
qemu-system-x86_64 -machine accel=tcg -cpu max -smp 1 -m 4096 -nic none \
    -nodefaults -no-reboot -display none -serial stdio -kernel "$vm/vmlinuz" \
    -initrd guest -append 'console=ttyS0 panic=1 quiet' | tee console
# A guest panic can also stop QEMU with status zero. Require the exit record.
status=$(tr -d '\r' < console | sed -n 's/^precheck exit \([0-9]*\)$/\1/p')
[[ $status =~ ^[0-9]+$ ]] || exit 1
exit "$status"
