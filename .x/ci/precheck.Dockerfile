FROM ubuntu:24.04 AS tools
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y \
    --no-install-recommends build-essential git gawk file xz-utils zip unzip nodejs \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /work

# On arm64, boot an x86-64 kernel. Translating individual processes can
# fail on the static seed or on tools produced by the seed.
FROM tools AS system
RUN apt-get update && apt-get install -y --no-install-recommends cpio iproute2 && \
    kernel=$(apt-cache depends linux-image-virtual | \
        awk '/Depends: linux-image-[0-9]/{print $2; exit}') && \
    test -n "$kernel" && apt-get download "$kernel" && \
    dpkg-deb -x linux-image-*.deb /kernel && cp /kernel/boot/vmlinuz-* /vmlinuz && \
    rm -rf /kernel linux-image-*.deb /var/lib/apt/lists/*
RUN cd / && find usr bin sbin lib lib64 etc root var tmp run work -xdev -print0 \
        > /paths && cpio --null -o -H newc < /paths > /guest.cpio

FROM scratch AS guest
COPY --from=system /vmlinuz /guest.cpio /
