package main

import (
	"encoding/binary"
	"io"
	"os"
)

func main() {
	var buf [4]byte
	if _, err := io.ReadFull(os.Stdin, buf[:1]); err != nil {
		panic(err)
	}
	h := uint32(buf[0])
	for n := uint32(1000000); n != 0; n-- {
		h = h*1664525 + n + h/65536
	}
	binary.LittleEndian.PutUint32(buf[:], h)
	if _, err := os.Stdout.Write(buf[:]); err != nil {
		panic(err)
	}
}
