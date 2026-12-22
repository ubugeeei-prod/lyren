# Standard library operation index

[19 · Library profile 1](19-services.md) · [Contents](README.md) · [21 · Effects, resources and concurrency](21-resources.md)

[Specification](README.md) · [Selection and derivation](17-library.md) · Book pp. 173–199

The design snapshot covers 231 Rust standard library traits and 631 associated functions and methods from Rust 1.100.1, counting four I/O prelude re-exports only once. It excludes inherent methods, per-type implementations, associated types and constants. Links point to the source declarations.

Select a name from the Lyren path using ordinary projection. Strip the markers first. `*` means required of the Rust implementer, `~` experimental and `!` unsafe. A dash indicates a constraint without callable members. This inventory sets design targets. It does not grant access to compiler operations, relax destruction rules or imply implementation, stabilization or platform availability.

See the [library profile](19-services.md) for design status and capability rules. The versioned random operations there supersede experimental markers for those operations only.

| Rust declaration | Lyren path or constraint | Members | Design |
| --- | --- | --- | --- |
| [`alloc::Allocator`](https://doc.rust-lang.org/1.100.1/std/alloc/trait.Allocator.html) | `std.alloc.allocator` | `*allocate` `*!deallocate` `allocate_zeroed` `!grow` `!grow_zeroed` `!shrink` | provided |
| [`~alloc::AllocatorClone`](https://doc.rust-lang.org/1.100.1/std/alloc/trait.AllocatorClone.html) | `type constraint` | `—` | experimental |
| [`alloc::GlobalAlloc`](https://doc.rust-lang.org/1.100.1/std/alloc/trait.GlobalAlloc.html) | `std.alloc.global_alloc` | `*!alloc` `*!dealloc` `!alloc_zeroed` `!realloc` | absent |
| [`~alloc::GlobalAllocator`](https://doc.rust-lang.org/1.100.1/std/alloc/trait.GlobalAllocator.html) | `type constraint` | `—` | absent |
| [`~alloc::StaticAllocator`](https://doc.rust-lang.org/1.100.1/std/alloc/trait.StaticAllocator.html) | `type constraint` | `—` | experimental |
| [`any::Any`](https://doc.rust-lang.org/1.100.1/std/any/trait.Any.html) | `std.any` | `*type_id` | provided |
| [`~any::TryAsDynCompatible`](https://doc.rust-lang.org/1.100.1/std/any/trait.TryAsDynCompatible.html) | `type constraint` | `—` | experimental |
| [`ascii::AsciiExt`](https://doc.rust-lang.org/1.100.1/std/ascii/trait.AsciiExt.html) | `std.ascii.ascii_ext` | `*is_ascii` `*to_ascii_uppercase` `*to_ascii_lowercase` `*eq_ignore_ascii_case` `*make_ascii_uppercase` `*make_ascii_lowercase` | absent |
| [`~async_iter::AsyncIterator`](https://doc.rust-lang.org/1.100.1/std/async_iter/trait.AsyncIterator.html) | `std.async_iter.async_iterator` | `*~poll_next` `~size_hint` | experimental |
| [`~async_iter::IntoAsyncIterator`](https://doc.rust-lang.org/1.100.1/std/async_iter/trait.IntoAsyncIterator.html) | `std.async_iter.into_async_iterator` | `*~into_async_iter` | experimental |
| [`borrow::Borrow`](https://doc.rust-lang.org/1.100.1/std/borrow/trait.Borrow.html) | `std.borrow` | `*borrow` | provided |
| [`borrow::BorrowMut`](https://doc.rust-lang.org/1.100.1/std/borrow/trait.BorrowMut.html) | `std.borrow` | `*borrow_mut` | provided |
| [`borrow::ToOwned`](https://doc.rust-lang.org/1.100.1/std/borrow/trait.ToOwned.html) | `std.borrow` | `*to_owned` `clone_into` | provided |
| [`~cell::CloneFromCell`](https://doc.rust-lang.org/1.100.1/std/cell/trait.CloneFromCell.html) | `type constraint` | `—` | experimental |
| [`clone::Clone`](https://doc.rust-lang.org/1.100.1/std/clone/trait.Clone.html) | `std.clone` | `*clone` `clone_from` | provided |
| [`~clone::CloneToUninit`](https://doc.rust-lang.org/1.100.1/std/clone/trait.CloneToUninit.html) | `std.clone.clone_to_uninit` | `*~!clone_to_uninit` | experimental |
| [`~clone::Share`](https://doc.rust-lang.org/1.100.1/std/clone/trait.Share.html) | `std.clone.share` | `~share` | experimental |
| [`~clone::TrivialClone`](https://doc.rust-lang.org/1.100.1/std/clone/trait.TrivialClone.html) | `type constraint` | `—` | experimental |
| [`~clone::UseCloned`](https://doc.rust-lang.org/1.100.1/std/clone/trait.UseCloned.html) | `type constraint` | `—` | experimental |
| [`~cmp::ClampBounds`](https://doc.rust-lang.org/1.100.1/std/cmp/trait.ClampBounds.html) | `std.cmp.clamp_bounds` | `*~clamp` | experimental |
| [`cmp::Eq`](https://doc.rust-lang.org/1.100.1/std/cmp/trait.Eq.html) | `type constraint` | `—` | provided |
| [`cmp::Ord`](https://doc.rust-lang.org/1.100.1/std/cmp/trait.Ord.html) | `std.cmp` | `*cmp` `max` `min` `clamp` `~clamp_to` | provided |
| [`cmp::PartialEq`](https://doc.rust-lang.org/1.100.1/std/cmp/trait.PartialEq.html) | `std.cmp` | `*eq` `ne` | provided |
| [`cmp::PartialOrd`](https://doc.rust-lang.org/1.100.1/std/cmp/trait.PartialOrd.html) | `std.cmp` | `*partial_cmp` `lt` `le` `gt` `ge` | provided |
| [`convert::AsMut`](https://doc.rust-lang.org/1.100.1/std/convert/trait.AsMut.html) | `std.convert` | `*as_mut` | provided |
| [`convert::AsRef`](https://doc.rust-lang.org/1.100.1/std/convert/trait.AsRef.html) | `std.convert` | `*as_ref` | provided |
| [`~convert::BoundedCastFromInt`](https://doc.rust-lang.org/1.100.1/std/convert/trait.BoundedCastFromInt.html) | `std.convert` | `*~wrapping_cast_from` `*~saturating_cast_from` | experimental |
| [`~convert::CheckedCastFromInt`](https://doc.rust-lang.org/1.100.1/std/convert/trait.CheckedCastFromInt.html) | `std.convert` | `*~checked_cast_from` `*~!unchecked_cast_from` `*~strict_cast_from` | experimental |
| [`~convert::FloatToFloat`](https://doc.rust-lang.org/1.100.1/std/convert/trait.FloatToFloat.html) | `type constraint` | `—` | experimental |
| [`~convert::FloatToInt`](https://doc.rust-lang.org/1.100.1/std/convert/trait.FloatToInt.html) | `type constraint` | `—` | experimental |
| [`convert::From`](https://doc.rust-lang.org/1.100.1/std/convert/trait.From.html) | `std.convert` | `*from` | provided |
| [`convert::Into`](https://doc.rust-lang.org/1.100.1/std/convert/trait.Into.html) | `std.convert` | `*into` | derived |
| [`convert::TryFrom`](https://doc.rust-lang.org/1.100.1/std/convert/trait.TryFrom.html) | `std.convert` | `*try_from` | provided |
| [`convert::TryInto`](https://doc.rust-lang.org/1.100.1/std/convert/trait.TryInto.html) | `std.convert` | `*try_into` | derived |
| [`default::Default`](https://doc.rust-lang.org/1.100.1/std/default/trait.Default.html) | `std.default` | `*default` | derived |
| [`error::Error`](https://doc.rust-lang.org/1.100.1/std/error/trait.Error.html) | `std.error` | `source` `description` `cause` `~provide` | provided |
| [`~ffi::VaArgSafe`](https://doc.rust-lang.org/1.100.1/std/ffi/trait.VaArgSafe.html) | `type constraint` | `—` | experimental |
| [`~field::Field`](https://doc.rust-lang.org/1.100.1/std/field/trait.Field.html) | `type constraint` | `—` | experimental |
| [`fmt::Binary`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.Binary.html) | `std.fmt.binary` | `*fmt` | provided |
| [`fmt::Debug`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.Debug.html) | `std.fmt.debug` | `*fmt` | provided |
| [`fmt::Display`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.Display.html) | `std.fmt.display` | `*fmt` | provided |
| [`fmt::LowerExp`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.LowerExp.html) | `std.fmt.lower_exp` | `*fmt` | provided |
| [`fmt::LowerHex`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.LowerHex.html) | `std.fmt.lower_hex` | `*fmt` | provided |
| [`fmt::Octal`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.Octal.html) | `std.fmt.octal` | `*fmt` | provided |
| [`fmt::Pointer`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.Pointer.html) | `std.fmt.pointer` | `*fmt` | provided |
| [`fmt::UpperExp`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.UpperExp.html) | `std.fmt.upper_exp` | `*fmt` | provided |
| [`fmt::UpperHex`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.UpperHex.html) | `std.fmt.upper_hex` | `*fmt` | provided |
| [`fmt::Write`](https://doc.rust-lang.org/1.100.1/std/fmt/trait.Write.html) | `std.fmt.write` | `*write_str` `write_char` `write_fmt` | provided |
| [`~future::AsyncDrop`](https://doc.rust-lang.org/1.100.1/std/future/trait.AsyncDrop.html) | `std.future.async_drop` | `*~drop` | experimental |
| [`future::Future`](https://doc.rust-lang.org/1.100.1/std/future/trait.Future.html) | `std.future` | `*poll` | provided |
| [`future::IntoFuture`](https://doc.rust-lang.org/1.100.1/std/future/trait.IntoFuture.html) | `std.future` | `*into_future` | provided |
| [`hash::BuildHasher`](https://doc.rust-lang.org/1.100.1/std/hash/trait.BuildHasher.html) | `std.hash.build_hasher` | `*build_hasher` `hash_one` | provided |
| [`hash::Hash`](https://doc.rust-lang.org/1.100.1/std/hash/trait.Hash.html) | `std.hash` | `*hash` `hash_slice` | provided |
| [`hash::Hasher`](https://doc.rust-lang.org/1.100.1/std/hash/trait.Hasher.html) | `std.hash.hasher` | `*finish` `*write` `write_u8` `write_u16` `write_u32` `write_u64` `write_u128` `write_usize` `write_i8` `write_i16` `write_i32` `write_i64` `write_i128` `write_isize` `~write_length_prefix` `~write_str` | provided |
| [`~intrinsics::fallback::CarryingMulAdd`](https://doc.rust-lang.org/1.100.1/std/intrinsics/fallback/trait.CarryingMulAdd.html) | `std.intrinsics.fallback.carrying_mul_add` | `*~carrying_mul_add` | absent |
| [`~intrinsics::fallback::CarrylessMul`](https://doc.rust-lang.org/1.100.1/std/intrinsics/fallback/trait.CarrylessMul.html) | `std.intrinsics.fallback.carryless_mul` | `*~carryless_mul` | absent |
| [`~intrinsics::fallback::DisjointBitOr`](https://doc.rust-lang.org/1.100.1/std/intrinsics/fallback/trait.DisjointBitOr.html) | `std.intrinsics.fallback.disjoint_bit_or` | `*~!disjoint_bitor` | absent |
| [`~intrinsics::fallback::FunnelShift`](https://doc.rust-lang.org/1.100.1/std/intrinsics/fallback/trait.FunnelShift.html) | `std.intrinsics.fallback.funnel_shift` | `*~!unchecked_funnel_shl` `*~!unchecked_funnel_shr` | absent |
| [`io::BufRead`](https://doc.rust-lang.org/1.100.1/std/io/trait.BufRead.html) | `std.io` | `*fill_buf` `*consume` `~has_data_left` `read_until` `skip_until` `read_line` `split` `lines` | provided |
| [`io::IsTerminal`](https://doc.rust-lang.org/1.100.1/std/io/trait.IsTerminal.html) | `std.io.is_terminal` | `*is_terminal` | provided |
| [`io::Read`](https://doc.rust-lang.org/1.100.1/std/io/trait.Read.html) | `std.io` | `read` `read_vectored` `~is_read_vectored` `read_to_end` `read_to_string` `read_exact` `~read_buf` `~read_buf_exact` `by_ref` `bytes` `chain` `take` `~read_array` `~read_le` `~read_be` | provided |
| [`io::Seek`](https://doc.rust-lang.org/1.100.1/std/io/trait.Seek.html) | `std.io` | `*seek` `rewind` `~stream_len` `stream_position` `seek_relative` | provided |
| [`io::Write`](https://doc.rust-lang.org/1.100.1/std/io/trait.Write.html) | `std.io.writer` | `*write` `*flush` `write_vectored` `~is_write_vectored` `write_all` `~write_all_vectored` `write_fmt` `by_ref` | provided |
| [`iter::DoubleEndedIterator`](https://doc.rust-lang.org/1.100.1/std/iter/trait.DoubleEndedIterator.html) | `std.iter` | `*next_back` `~next_chunk_back` `~advance_back_by` `nth_back` `try_rfold` `rfold` `rfind` | provided |
| [`iter::ExactSizeIterator`](https://doc.rust-lang.org/1.100.1/std/iter/trait.ExactSizeIterator.html) | `std.iter` | `len` `~is_empty` | provided |
| [`iter::Extend`](https://doc.rust-lang.org/1.100.1/std/iter/trait.Extend.html) | `std.iter` | `*extend` `~extend_one` `~extend_reserve` | provided |
| [`iter::FromIterator`](https://doc.rust-lang.org/1.100.1/std/iter/trait.FromIterator.html) | `std.iter` | `*from_iter` | provided |
| [`iter::FusedIterator`](https://doc.rust-lang.org/1.100.1/std/iter/trait.FusedIterator.html) | `type constraint` | `—` | derived |
| [`iter::IntoIterator`](https://doc.rust-lang.org/1.100.1/std/iter/trait.IntoIterator.html) | `std.iter` | `*into_iter` | derived |
| [`iter::Iterator`](https://doc.rust-lang.org/1.100.1/std/iter/trait.Iterator.html) | `std.iter` | `*next` `~next_chunk` `size_hint` `count` `last` `~advance_by` `nth` `step_by` `chain` `zip` `~intersperse` `~intersperse_with` `map` `for_each` `filter` `filter_map` `enumerate` `peekable` `skip_while` `take_while` `map_while` `skip` `take` `scan` `flat_map` `flatten` `~map_windows` `fuse` `inspect` `by_ref` `collect` `~try_collect` `~collect_into` `partition` `~partition_in_place` `~is_partitioned` `try_fold` `try_for_each` `fold` `reduce` `~try_reduce` `all` `any` `find` `find_map` `~try_find` `position` `rposition` `max` `min` `max_by_key` `max_by` `min_by_key` `min_by` `rev` `unzip` `copied` `cloned` `cycle` `~array_chunks` `sum` `product` `cmp` `~cmp_by` `partial_cmp` `~partial_cmp_by` `eq` `~eq_by` `ne` `lt` `le` `gt` `ge` `is_sorted` `is_sorted_by` `is_sorted_by_key` | provided |
| [`iter::Product`](https://doc.rust-lang.org/1.100.1/std/iter/trait.Product.html) | `std.iter.product_ops` | `*product` | provided |
| [`~iter::Step`](https://doc.rust-lang.org/1.100.1/std/iter/trait.Step.html) | `std.iter.step` | `*~steps_between` `*~forward_checked` `*~forward_overflowing` `*~backward_checked` `*~backward_overflowing` `~forward` `~!forward_unchecked` `~backward` `~!backward_unchecked` | experimental |
| [`iter::Sum`](https://doc.rust-lang.org/1.100.1/std/iter/trait.Sum.html) | `std.iter.sum_ops` | `*sum` | provided |
| [`~iter::TrustedLen`](https://doc.rust-lang.org/1.100.1/std/iter/trait.TrustedLen.html) | `type constraint` | `—` | experimental |
| [`~iter::TrustedStep`](https://doc.rust-lang.org/1.100.1/std/iter/trait.TrustedStep.html) | `type constraint` | `—` | experimental |
| [`~marker::CoerceShared`](https://doc.rust-lang.org/1.100.1/std/marker/trait.CoerceShared.html) | `type constraint` | `—` | experimental |
| [`~marker::ConstParamTy_`](https://doc.rust-lang.org/1.100.1/std/marker/trait.ConstParamTy_.html) | `type constraint` | `—` | experimental |
| [`marker::Copy`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Copy.html) | `type constraint` | `—` | provided |
| [`~marker::Destruct`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Destruct.html) | `type constraint` | `—` | experimental |
| [`~marker::DiscriminantKind`](https://doc.rust-lang.org/1.100.1/std/marker/trait.DiscriminantKind.html) | `type constraint` | `—` | experimental |
| [`~marker::Freeze`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Freeze.html) | `type constraint` | `—` | experimental |
| [`~marker::MetaSized`](https://doc.rust-lang.org/1.100.1/std/marker/trait.MetaSized.html) | `type constraint` | `—` | experimental |
| [`~marker::PointeeSized`](https://doc.rust-lang.org/1.100.1/std/marker/trait.PointeeSized.html) | `type constraint` | `—` | experimental |
| [`~marker::Reborrow`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Reborrow.html) | `type constraint` | `—` | experimental |
| [`marker::Send`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Send.html) | `type constraint` | `—` | derived |
| [`marker::Sized`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Sized.html) | `type constraint` | `—` | derived |
| [`~marker::StructuralPartialEq`](https://doc.rust-lang.org/1.100.1/std/marker/trait.StructuralPartialEq.html) | `type constraint` | `—` | experimental |
| [`marker::Sync`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Sync.html) | `type constraint` | `—` | derived |
| [`~marker::Tuple`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Tuple.html) | `type constraint` | `—` | experimental |
| [`marker::Unpin`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Unpin.html) | `type constraint` | `—` | derived |
| [`~marker::UnsafeUnpin`](https://doc.rust-lang.org/1.100.1/std/marker/trait.UnsafeUnpin.html) | `type constraint` | `—` | experimental |
| [`~marker::Unsize`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Unsize.html) | `type constraint` | `—` | experimental |
| [`~marker::Variance`](https://doc.rust-lang.org/1.100.1/std/marker/trait.Variance.html) | `type constraint` | `—` | experimental |
| [`~mem::TransmuteFrom`](https://doc.rust-lang.org/1.100.1/std/mem/trait.TransmuteFrom.html) | `std.mem.transmute_from` | `~!transmute` | experimental |
| [`net::ToSocketAddrs`](https://doc.rust-lang.org/1.100.1/std/net/trait.ToSocketAddrs.html) | `std.net.to_socket_addrs` | `*to_socket_addrs` | provided |
| [`~num::ZeroablePrimitive`](https://doc.rust-lang.org/1.100.1/std/num/trait.ZeroablePrimitive.html) | `type constraint` | `—` | experimental |
| [`ops::Add`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Add.html) | `std.ops` | `*add` | provided |
| [`ops::AddAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.AddAssign.html) | `std.ops` | `*add_assign` | provided |
| [`ops::AsyncFn`](https://doc.rust-lang.org/1.100.1/std/ops/trait.AsyncFn.html) | `std.ops` | `*~async_call` | provided |
| [`ops::AsyncFnMut`](https://doc.rust-lang.org/1.100.1/std/ops/trait.AsyncFnMut.html) | `std.ops` | `*~async_call_mut` | provided |
| [`ops::AsyncFnOnce`](https://doc.rust-lang.org/1.100.1/std/ops/trait.AsyncFnOnce.html) | `std.ops` | `*~async_call_once` | provided |
| [`ops::BitAnd`](https://doc.rust-lang.org/1.100.1/std/ops/trait.BitAnd.html) | `std.ops` | `*bitand` | provided |
| [`ops::BitAndAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.BitAndAssign.html) | `std.ops` | `*bitand_assign` | provided |
| [`ops::BitOr`](https://doc.rust-lang.org/1.100.1/std/ops/trait.BitOr.html) | `std.ops` | `*bitor` | provided |
| [`ops::BitOrAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.BitOrAssign.html) | `std.ops` | `*bitor_assign` | provided |
| [`ops::BitXor`](https://doc.rust-lang.org/1.100.1/std/ops/trait.BitXor.html) | `std.ops` | `*bitxor` | provided |
| [`ops::BitXorAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.BitXorAssign.html) | `std.ops` | `*bitxor_assign` | provided |
| [`~ops::CoerceUnsized`](https://doc.rust-lang.org/1.100.1/std/ops/trait.CoerceUnsized.html) | `type constraint` | `—` | experimental |
| [`~ops::Coroutine`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Coroutine.html) | `std.ops` | `*~resume` | experimental |
| [`ops::Deref`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Deref.html) | `std.ops` | `*deref` | provided |
| [`ops::DerefMut`](https://doc.rust-lang.org/1.100.1/std/ops/trait.DerefMut.html) | `std.ops` | `*deref_mut` | provided |
| [`~ops::DerefPure`](https://doc.rust-lang.org/1.100.1/std/ops/trait.DerefPure.html) | `type constraint` | `—` | experimental |
| [`~ops::DispatchFromDyn`](https://doc.rust-lang.org/1.100.1/std/ops/trait.DispatchFromDyn.html) | `type constraint` | `—` | experimental |
| [`ops::Div`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Div.html) | `std.ops` | `*div` | provided |
| [`ops::DivAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.DivAssign.html) | `std.ops` | `*div_assign` | provided |
| [`ops::Drop`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Drop.html) | `std.ops` | `drop` `~pin_drop` | provided |
| [`ops::Fn`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Fn.html) | `std.ops` | `*~call` | provided |
| [`ops::FnMut`](https://doc.rust-lang.org/1.100.1/std/ops/trait.FnMut.html) | `std.ops` | `*~call_mut` | provided |
| [`ops::FnOnce`](https://doc.rust-lang.org/1.100.1/std/ops/trait.FnOnce.html) | `std.ops` | `*~call_once` | provided |
| [`~ops::FnPtr`](https://doc.rust-lang.org/1.100.1/std/ops/trait.FnPtr.html) | `std.ops` | `*~as_ptr` `*~!from_ptr` `~addr` | experimental |
| [`~ops::FromResidual`](https://doc.rust-lang.org/1.100.1/std/ops/trait.FromResidual.html) | `std.ops` | `*~from_residual` | experimental |
| [`ops::Index`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Index.html) | `std.ops` | `*index` | provided |
| [`ops::IndexMut`](https://doc.rust-lang.org/1.100.1/std/ops/trait.IndexMut.html) | `std.ops` | `*index_mut` | provided |
| [`~ops::IntoBounds`](https://doc.rust-lang.org/1.100.1/std/ops/trait.IntoBounds.html) | `std.ops` | `*~into_bounds` `~intersect` | experimental |
| [`ops::Mul`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Mul.html) | `std.ops` | `*mul` | provided |
| [`ops::MulAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.MulAssign.html) | `std.ops` | `*mul_assign` | provided |
| [`ops::Neg`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Neg.html) | `std.ops` | `*neg` | provided |
| [`ops::Not`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Not.html) | `std.ops` | `*not` | provided |
| [`~ops::OneSidedRange`](https://doc.rust-lang.org/1.100.1/std/ops/trait.OneSidedRange.html) | `std.ops` | `*~bound` | experimental |
| [`ops::RangeBounds`](https://doc.rust-lang.org/1.100.1/std/ops/trait.RangeBounds.html) | `std.ops` | `*start_bound` `*end_bound` `contains` `~is_empty` | provided |
| [`~ops::Receiver`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Receiver.html) | `type constraint` | `—` | experimental |
| [`ops::Rem`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Rem.html) | `std.ops` | `*rem` | provided |
| [`ops::RemAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.RemAssign.html) | `std.ops` | `*rem_assign` | provided |
| [`~ops::Residual`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Residual.html) | `type constraint` | `—` | experimental |
| [`ops::Shl`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Shl.html) | `std.ops` | `*shl` | provided |
| [`ops::ShlAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.ShlAssign.html) | `std.ops` | `*shl_assign` | provided |
| [`ops::Shr`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Shr.html) | `std.ops` | `*shr` | provided |
| [`ops::ShrAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.ShrAssign.html) | `std.ops` | `*shr_assign` | provided |
| [`ops::Sub`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Sub.html) | `std.ops` | `*sub` | provided |
| [`ops::SubAssign`](https://doc.rust-lang.org/1.100.1/std/ops/trait.SubAssign.html) | `std.ops` | `*sub_assign` | provided |
| [`~ops::Try`](https://doc.rust-lang.org/1.100.1/std/ops/trait.Try.html) | `std.ops` | `*~from_output` `*~branch` | experimental |
| [`os::darwin::fs::FileTimesExt`](https://doc.rust-lang.org/1.100.1/std/os/darwin/fs/trait.FileTimesExt.html) | `std.os.darwin.fs.file_times_ext` | `*set_created` | target-only |
| [`os::darwin::fs::MetadataExt`](https://doc.rust-lang.org/1.100.1/std/os/darwin/fs/trait.MetadataExt.html) | `std.os.darwin.fs.metadata_ext` | `*as_raw_stat` `*st_dev` `*st_ino` `*st_mode` `*st_nlink` `*st_uid` `*st_gid` `*st_rdev` `*st_size` `*st_atime` `*st_atime_nsec` `*st_mtime` `*st_mtime_nsec` `*st_ctime` `*st_ctime_nsec` `*st_birthtime` `*st_birthtime_nsec` `*st_blksize` `*st_blocks` `*st_flags` `*st_gen` `*st_lspare` | target-only |
| [`os::fd::AsFd`](https://doc.rust-lang.org/1.100.1/std/os/fd/trait.AsFd.html) | `std.os.fd.as_fd` | `*as_fd` | target-only |
| [`os::fd::AsRawFd`](https://doc.rust-lang.org/1.100.1/std/os/fd/trait.AsRawFd.html) | `std.os.fd.as_raw_fd` | `*as_raw_fd` | target-only |
| [`os::fd::FromRawFd`](https://doc.rust-lang.org/1.100.1/std/os/fd/trait.FromRawFd.html) | `std.os.fd.from_raw_fd` | `*!from_raw_fd` | target-only |
| [`os::fd::IntoRawFd`](https://doc.rust-lang.org/1.100.1/std/os/fd/trait.IntoRawFd.html) | `std.os.fd.into_raw_fd` | `*into_raw_fd` | target-only |
| [`os::linux::fs::MetadataExt`](https://doc.rust-lang.org/1.100.1/std/os/linux/fs/trait.MetadataExt.html) | `std.os.linux.fs.metadata_ext` | `*as_raw_stat` `*st_dev` `*st_ino` `*st_mode` `*st_nlink` `*st_uid` `*st_gid` `*st_rdev` `*st_size` `*st_atime` `*st_atime_nsec` `*st_mtime` `*st_mtime_nsec` `*st_ctime` `*st_ctime_nsec` `*st_blksize` `*st_blocks` | target-only |
| [`os::linux::net::SocketAddrExt`](https://doc.rust-lang.org/1.100.1/std/os/linux/net/trait.SocketAddrExt.html) | `std.os.linux.net.socket_addr_ext` | `*from_abstract_name` `*as_abstract_name` | target-only |
| [`os::linux::net::TcpStreamExt`](https://doc.rust-lang.org/1.100.1/std/os/linux/net/trait.TcpStreamExt.html) | `std.os.linux.net.tcp_stream_ext` | `*set_quickack` `*quickack` `*~set_deferaccept` `*~deferaccept` | target-only |
| [`~os::linux::net::UnixSocketExt`](https://doc.rust-lang.org/1.100.1/std/os/linux/net/trait.UnixSocketExt.html) | `std.os.linux.net.unix_socket_ext` | `*~passcred` `*~set_passcred` | experimental |
| [`~os::linux::process::ChildExt`](https://doc.rust-lang.org/1.100.1/std/os/linux/process/trait.ChildExt.html) | `std.os.linux.process.child_ext` | `*~pidfd` `*~into_pidfd` | experimental |
| [`~os::linux::process::CommandExt`](https://doc.rust-lang.org/1.100.1/std/os/linux/process/trait.CommandExt.html) | `std.os.linux.process.command_ext` | `*~create_pidfd` | experimental |
| [`os::unix::ffi::OsStrExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/ffi/trait.OsStrExt.html) | `std.os.unix.ffi.os_str_ext` | `*from_bytes` `*as_bytes` | target-only |
| [`os::unix::ffi::OsStringExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/ffi/trait.OsStringExt.html) | `std.os.unix.ffi.os_string_ext` | `*from_vec` `*into_vec` | target-only |
| [`os::unix::fs::DirBuilderExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.DirBuilderExt.html) | `std.os.unix.fs.dir_builder_ext` | `*mode` | target-only |
| [`os::unix::fs::DirEntryExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.DirEntryExt.html) | `std.os.unix.fs.dir_entry_ext` | `*ino` | target-only |
| [`~os::unix::fs::DirEntryExt2`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.DirEntryExt2.html) | `std.os.unix.fs.dir_entry_ext2` | `*~file_name_ref` | experimental |
| [`os::unix::fs::FileExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.FileExt.html) | `std.os.unix.fs.file_ext` | `*read_at` `*write_at` `~read_vectored_at` `read_exact_at` `~read_buf_at` `~read_buf_exact_at` `~write_vectored_at` `write_all_at` | target-only |
| [`os::unix::fs::FileTypeExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.FileTypeExt.html) | `std.os.unix.fs.file_type_ext` | `*is_block_device` `*is_char_device` `*is_fifo` `*is_socket` | target-only |
| [`os::unix::fs::MetadataExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.MetadataExt.html) | `std.os.unix.fs.metadata_ext` | `*dev` `*ino` `*mode` `*nlink` `*uid` `*gid` `*rdev` `*size` `*atime` `*atime_nsec` `*mtime` `*mtime_nsec` `*ctime` `*ctime_nsec` `*blksize` `*blocks` | target-only |
| [`os::unix::fs::OpenOptionsExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.OpenOptionsExt.html) | `std.os.unix.fs.open_options_ext` | `*mode` `*custom_flags` | target-only |
| [`os::unix::fs::PermissionsExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/fs/trait.PermissionsExt.html) | `std.os.unix.fs.permissions_ext` | `*mode` `*set_mode` `*from_mode` | target-only |
| [`~os::unix::io::StdioExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/io/trait.StdioExt.html) | `std.os.unix.io.stdio_ext` | `*~set_fd` `*~replace_fd` `*~take_fd` | experimental |
| [`~os::unix::process::ChildExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/process/trait.ChildExt.html) | `std.os.unix.process.child_ext` | `*~send_signal` `*~send_process_group_signal` `*~kill_process_group` | experimental |
| [`os::unix::process::CommandExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/process/trait.CommandExt.html) | `std.os.unix.process.command_ext` | `*uid` `*gid` `*~groups` `*!pre_exec` `*exec` `*arg0` `*process_group` `*~chroot` `*setsid` `!before_exec` | target-only |
| [`os::unix::process::ExitStatusExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/process/trait.ExitStatusExt.html) | `std.os.unix.process.exit_status_ext` | `*from_raw` `*signal` `*core_dumped` `*stopped_signal` `*continued` `*into_raw` | target-only |
| [`os::unix::thread::JoinHandleExt`](https://doc.rust-lang.org/1.100.1/std/os/unix/thread/trait.JoinHandleExt.html) | `std.os.unix.thread.join_handle_ext` | `*as_pthread_t` `*into_pthread_t` | target-only |
| [`os::wasi::ffi::OsStrExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/ffi/trait.OsStrExt.html) | `std.os.wasi.ffi.os_str_ext` | `*from_bytes` `*as_bytes` | target-only |
| [`os::wasi::ffi::OsStringExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/ffi/trait.OsStringExt.html) | `std.os.wasi.ffi.os_string_ext` | `*from_vec` `*into_vec` | target-only |
| [`~os::wasi::fs::DirEntryExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/fs/trait.DirEntryExt.html) | `std.os.wasi.fs.dir_entry_ext` | `*~ino` | experimental |
| [`~os::wasi::fs::FileExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/fs/trait.FileExt.html) | `std.os.wasi.fs.file_ext` | `*~read_at` `*~read_vectored_at` `*~read_buf_at` `*~write_at` `*~write_vectored_at` `~read_exact_at` `~write_all_at` | experimental |
| [`~os::wasi::fs::FileTypeExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/fs/trait.FileTypeExt.html) | `std.os.wasi.fs.file_type_ext` | `*~is_block_device` `*~is_char_device` `*~is_socket` | experimental |
| [`~os::wasi::fs::MetadataExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/fs/trait.MetadataExt.html) | `std.os.wasi.fs.metadata_ext` | `*~dev` `*~ino` `*~nlink` | experimental |
| [`~os::wasi::fs::OpenOptionsExt`](https://doc.rust-lang.org/1.100.1/std/os/wasi/fs/trait.OpenOptionsExt.html) | `std.os.wasi.fs.open_options_ext` | `*~custom_flags` | experimental |
| [`os::windows::ffi::OsStrExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/ffi/trait.OsStrExt.html) | `std.os.windows.ffi.os_str_ext` | `*encode_wide` | target-only |
| [`os::windows::ffi::OsStringExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/ffi/trait.OsStringExt.html) | `std.os.windows.ffi.os_string_ext` | `*from_wide` | target-only |
| [`os::windows::fs::FileExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.FileExt.html) | `std.os.windows.fs.file_ext` | `*seek_read` `*seek_write` `~seek_read_exact` `~seek_read_buf` `~seek_write_all` | target-only |
| [`os::windows::fs::FileTimesExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.FileTimesExt.html) | `std.os.windows.fs.file_times_ext` | `*set_created` | target-only |
| [`os::windows::fs::FileTypeExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.FileTypeExt.html) | `std.os.windows.fs.file_type_ext` | `*is_symlink_dir` `*is_symlink_file` | target-only |
| [`os::windows::fs::MetadataExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.MetadataExt.html) | `std.os.windows.fs.metadata_ext` | `*file_attributes` `*creation_time` `*last_access_time` `*last_write_time` `*file_size` `*~volume_serial_number` `*~number_of_links` `*~file_index` `*~change_time` | target-only |
| [`os::windows::fs::OpenOptionsExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.OpenOptionsExt.html) | `std.os.windows.fs.open_options_ext` | `*access_mode` `*share_mode` `*custom_flags` `*attributes` `*security_qos_flags` | target-only |
| [`~os::windows::fs::OpenOptionsExt2`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.OpenOptionsExt2.html) | `std.os.windows.fs.open_options_ext2` | `*~freeze_last_access_time` `*~freeze_last_write_time` | experimental |
| [`~os::windows::fs::PermissionsExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/fs/trait.PermissionsExt.html) | `std.os.windows.fs.permissions_ext` | `*~file_attributes` `*~set_file_attributes` `*~from_file_attributes` | experimental |
| [`os::windows::io::AsHandle`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.AsHandle.html) | `std.os.windows.io.as_handle` | `*as_handle` | target-only |
| [`os::windows::io::AsRawHandle`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.AsRawHandle.html) | `std.os.windows.io.as_raw_handle` | `*as_raw_handle` | target-only |
| [`os::windows::io::AsRawSocket`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.AsRawSocket.html) | `std.os.windows.io.as_raw_socket` | `*as_raw_socket` | target-only |
| [`os::windows::io::AsSocket`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.AsSocket.html) | `std.os.windows.io.as_socket` | `*as_socket` | target-only |
| [`os::windows::io::FromRawHandle`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.FromRawHandle.html) | `std.os.windows.io.from_raw_handle` | `*!from_raw_handle` | target-only |
| [`os::windows::io::FromRawSocket`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.FromRawSocket.html) | `std.os.windows.io.from_raw_socket` | `*!from_raw_socket` | target-only |
| [`os::windows::io::IntoRawHandle`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.IntoRawHandle.html) | `std.os.windows.io.into_raw_handle` | `*into_raw_handle` | target-only |
| [`os::windows::io::IntoRawSocket`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.IntoRawSocket.html) | `std.os.windows.io.into_raw_socket` | `*into_raw_socket` | target-only |
| [`~os::windows::io::StdioExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/io/trait.StdioExt.html) | `std.os.windows.io.stdio_ext` | `*~set_handle` `*~replace_handle` `*~take_handle` | experimental |
| [`os::windows::process::ChildExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/process/trait.ChildExt.html) | `std.os.windows.process.child_ext` | `*main_thread_handle` | target-only |
| [`os::windows::process::CommandExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/process/trait.CommandExt.html) | `std.os.windows.process.command_ext` | `*creation_flags` `*~desktop` `*show_window` `*~force_quotes` `*raw_arg` `*~async_pipes` `*~spawn_with_attributes` `*~startupinfo_fullscreen` `*~startupinfo_untrusted_source` `*~startupinfo_force_feedback` `*~inherit_handles` | target-only |
| [`~os::windows::process::ExitCodeExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/process/trait.ExitCodeExt.html) | `std.os.windows.process.exit_code_ext` | `*~from_raw` | experimental |
| [`os::windows::process::ExitStatusExt`](https://doc.rust-lang.org/1.100.1/std/os/windows/process/trait.ExitStatusExt.html) | `std.os.windows.process.exit_status_ext` | `*from_raw` | target-only |
| [`panic::RefUnwindSafe`](https://doc.rust-lang.org/1.100.1/std/panic/trait.RefUnwindSafe.html) | `type constraint` | `—` | absent |
| [`panic::UnwindSafe`](https://doc.rust-lang.org/1.100.1/std/panic/trait.UnwindSafe.html) | `type constraint` | `—` | absent |
| [`~pin::PinSafePointer`](https://doc.rust-lang.org/1.100.1/std/pin/trait.PinSafePointer.html) | `type constraint` | `—` | experimental |
| [`process::Termination`](https://doc.rust-lang.org/1.100.1/std/process/trait.Termination.html) | `std.process.termination` | `*report` | provided |
| [`~ptr::Pointee`](https://doc.rust-lang.org/1.100.1/std/ptr/trait.Pointee.html) | `type constraint` | `—` | experimental |
| [`~random::Distribution`](https://doc.rust-lang.org/1.100.1/std/random/trait.Distribution.html) | `std.random.distribution` | `*~sample` | provided |
| [`~random::Rng`](https://doc.rust-lang.org/1.100.1/std/random/trait.Rng.html) | `std.random.rng` | `*~fill_bytes` | provided |
| [`~simd::MaskElement`](https://doc.rust-lang.org/1.100.1/std/simd/trait.MaskElement.html) | `type constraint` | `—` | experimental |
| [`~simd::Select`](https://doc.rust-lang.org/1.100.1/std/simd/trait.Select.html) | `std.simd.select` | `*~select` | experimental |
| [`~simd::SimdCast`](https://doc.rust-lang.org/1.100.1/std/simd/trait.SimdCast.html) | `type constraint` | `—` | experimental |
| [`~simd::SimdElement`](https://doc.rust-lang.org/1.100.1/std/simd/trait.SimdElement.html) | `type constraint` | `—` | experimental |
| [`~simd::StdFloat`](https://doc.rust-lang.org/1.100.1/std/simd/trait.StdFloat.html) | `std.simd.std_float` | `*~fract` `~mul_add` `~sqrt` `~sin` `~cos` `~exp` `~exp2` `~ln` `~log` `~log2` `~log10` `~ceil` `~floor` `~round` `~trunc` `~round_ties_even` | experimental |
| [`~simd::Swizzle`](https://doc.rust-lang.org/1.100.1/std/simd/trait.Swizzle.html) | `std.simd.swizzle` | `~swizzle` `~concat_swizzle` `~swizzle_mask` `~concat_swizzle_mask` | experimental |
| [`~simd::ToBytes`](https://doc.rust-lang.org/1.100.1/std/simd/trait.ToBytes.html) | `std.simd.to_bytes` | `*~to_ne_bytes` `*~to_be_bytes` `*~to_le_bytes` `*~from_ne_bytes` `*~from_be_bytes` `*~from_le_bytes` | experimental |
| [`~simd::cmp::SimdOrd`](https://doc.rust-lang.org/1.100.1/std/simd/cmp/trait.SimdOrd.html) | `std.simd.cmp.simd_ord` | `*~simd_max` `*~simd_min` `*~simd_clamp` | experimental |
| [`~simd::cmp::SimdPartialEq`](https://doc.rust-lang.org/1.100.1/std/simd/cmp/trait.SimdPartialEq.html) | `std.simd.cmp.simd_partial_eq` | `*~simd_eq` `*~simd_ne` | experimental |
| [`~simd::cmp::SimdPartialOrd`](https://doc.rust-lang.org/1.100.1/std/simd/cmp/trait.SimdPartialOrd.html) | `std.simd.cmp.simd_partial_ord` | `*~simd_lt` `*~simd_le` `*~simd_gt` `*~simd_ge` | experimental |
| [`~simd::num::SimdFloat`](https://doc.rust-lang.org/1.100.1/std/simd/num/trait.SimdFloat.html) | `std.simd.num.simd_float` | `*~cast` `*~!to_int_unchecked` `*~to_bits` `*~from_bits` `*~abs` `*~recip` `*~to_degrees` `*~to_radians` `*~is_sign_positive` `*~is_sign_negative` `*~is_nan` `*~is_infinite` `*~is_finite` `*~is_subnormal` `*~is_normal` `*~signum` `*~copysign` `*~simd_min` `*~simd_max` `*~simd_clamp` `*~reduce_sum` `*~reduce_product` `*~reduce_max` `*~reduce_min` | experimental |
| [`~simd::num::SimdInt`](https://doc.rust-lang.org/1.100.1/std/simd/num/trait.SimdInt.html) | `std.simd.num.simd_int` | `*~cast` `*~saturating_add` `*~saturating_sub` `*~abs` `*~abs_diff` `*~saturating_abs` `*~saturating_neg` `*~is_positive` `*~is_negative` `*~signum` `*~reduce_sum` `*~reduce_product` `*~reduce_max` `*~reduce_min` `*~reduce_and` `*~reduce_or` `*~reduce_xor` `*~swap_bytes` `*~reverse_bits` `*~count_ones` `*~count_zeros` `*~leading_zeros` `*~trailing_zeros` `*~leading_ones` `*~trailing_ones` | experimental |
| [`~simd::num::SimdUint`](https://doc.rust-lang.org/1.100.1/std/simd/num/trait.SimdUint.html) | `std.simd.num.simd_uint` | `*~cast` `*~wrapping_neg` `*~saturating_add` `*~saturating_sub` `*~abs_diff` `*~reduce_sum` `*~reduce_product` `*~reduce_max` `*~reduce_min` `*~reduce_and` `*~reduce_or` `*~reduce_xor` `*~swap_bytes` `*~reverse_bits` `*~count_ones` `*~count_zeros` `*~leading_zeros` `*~trailing_zeros` `*~leading_ones` `*~trailing_ones` | experimental |
| [`~simd::ptr::SimdConstPtr`](https://doc.rust-lang.org/1.100.1/std/simd/ptr/trait.SimdConstPtr.html) | `std.simd.ptr.simd_const_ptr` | `*~is_null` `*~cast` `*~cast_mut` `*~addr` `*~with_addr` `*~expose_provenance` `*~wrapping_offset` `*~wrapping_add` `*~wrapping_sub` | experimental |
| [`~simd::ptr::SimdMutPtr`](https://doc.rust-lang.org/1.100.1/std/simd/ptr/trait.SimdMutPtr.html) | `std.simd.ptr.simd_mut_ptr` | `*~is_null` `*~cast` `*~cast_const` `*~addr` `*~with_addr` `*~expose_provenance` `*~wrapping_offset` `*~wrapping_add` `*~wrapping_sub` | experimental |
| [`~slice::Concat`](https://doc.rust-lang.org/1.100.1/std/slice/trait.Concat.html) | `std.slice.concat` | `*~concat` | experimental |
| [`~slice::Join`](https://doc.rust-lang.org/1.100.1/std/slice/trait.Join.html) | `std.slice.join` | `*~join` | experimental |
| [`slice::SliceIndex`](https://doc.rust-lang.org/1.100.1/std/slice/trait.SliceIndex.html) | `std.slice.slice_index` | `*~get` `*~get_mut` `*~!get_unchecked` `*~!get_unchecked_mut` `*~index` `*~index_mut` | provided |
| [`str::FromStr`](https://doc.rust-lang.org/1.100.1/std/str/trait.FromStr.html) | `std.str` | `*from_str` | provided |
| [`~str::pattern::DoubleEndedSearcher`](https://doc.rust-lang.org/1.100.1/std/str/pattern/trait.DoubleEndedSearcher.html) | `type constraint` | `—` | experimental |
| [`~str::pattern::Pattern`](https://doc.rust-lang.org/1.100.1/std/str/pattern/trait.Pattern.html) | `std.str.pattern` | `*~into_searcher` `~is_contained_in` `~is_prefix_of` `~is_suffix_of` `~strip_prefix_of` `~strip_suffix_of` `~as_utf8_pattern` | experimental |
| [`~str::pattern::ReverseSearcher`](https://doc.rust-lang.org/1.100.1/std/str/pattern/trait.ReverseSearcher.html) | `std.str.pattern.reverse_searcher` | `*~next_back` `~next_match_back` `~next_reject_back` | experimental |
| [`~str::pattern::Searcher`](https://doc.rust-lang.org/1.100.1/std/str/pattern/trait.Searcher.html) | `std.str.pattern.searcher` | `*~haystack` `*~next` `~next_match` `~next_reject` | experimental |
| [`string::ToString`](https://doc.rust-lang.org/1.100.1/std/string/trait.ToString.html) | `std.string` | `*to_string` | derived |
| [`~sync::atomic::AtomicPrimitive`](https://doc.rust-lang.org/1.100.1/std/sync/atomic/trait.AtomicPrimitive.html) | `type constraint` | `—` | experimental |
| [`~task::LocalWake`](https://doc.rust-lang.org/1.100.1/std/task/trait.LocalWake.html) | `std.task.local_wake` | `*~wake` `~wake_by_ref` | experimental |
| [`task::Wake`](https://doc.rust-lang.org/1.100.1/std/task/trait.Wake.html) | `std.task.wake` | `*wake` `wake_by_ref` | provided |
