# Decisions replaced or not needed now

[Contents](README.md) · [Decisions](decisions.md)

Status: proposed, like the [decisions](decisions.md) that hold.

“Superseded” names the record that decides now. For a feature the last column gives its
class. The [later features](later.md) have what is left of their designs.

| Record | Decision | Now |
| --- | --- | --- |
| <a id="adr-003"></a>ADR-003 | Wire v0 is frozen, and v1 is a new format with its own reader | Superseded by ADR-069. Upstream has removed Wire v0 |
| <a id="adr-007"></a>ADR-007 | The type set is closed, without vectors, `f128` and other widths | Superseded by ADR-064, then by ADR-075. Needed are words, floats, `ptr`, `own`, `state` and function references |
| <a id="adr-009"></a>ADR-009 | An enum is a tag with a payload, without niche layouts | Superseded by ADR-064. Lowered: a sum is a tag and words, or a compact code that the producer chooses |
| <a id="adr-013"></a>ADR-013 | A linear certificate proves that two ranges do not overlap | Feature `cert`, lowered. `split` needs none, see ADR-016 |
| <a id="adr-014"></a>ADR-014 | Different edges may pass the same state | Part of [ADR-015](decisions.md#adr-015) now |
| <a id="adr-019"></a>ADR-019 | A trace event is an instruction with a number | Not used. `write` or a foreign call does it |
| <a id="adr-024"></a>ADR-024 | A function declares its effects, divided into state effects and control effects | Superseded by ADR-069 and ADR-075. A module has no effect list. See ADR-025 |
| <a id="adr-029"></a>ADR-029 | There are no exceptions, and a trap is final | Superseded by ADR-064. Both parts hold again: `exceptions` is not used, and ADR-011 has the rule for traps |
| <a id="adr-030"></a>ADR-030 | There are no `async` instructions, and the front end builds state machines | Superseded by ADR-064. Holds again by ADR-075: `async` is lowered |
| <a id="adr-031"></a>ADR-031 | Vectors wait for a later version | Superseded by ADR-064. Holds again by ADR-075: `simd` is later, and vector code of the source becomes scalar code |
| <a id="adr-033"></a>ADR-033 | A global has a constant initializer and its own origin | No form yet. Constants and globals live in flat memory, see [open points](instructions.md#12-open-points) |
| <a id="adr-036"></a>ADR-036 | The format has a text and a binary form and no JSON | Superseded by ADR-069 |
| <a id="adr-037"></a>ADR-037 | The binary form is canonical, and its bytes are the identity of a module | On hold by ADR-069 until an artifact needs it |
| <a id="adr-047"></a>ADR-047 | ELF64 for x86-64 and AArch64 comes first, linked statically | Superseded by ADR-064, then by ADR-077 |
| <a id="adr-049"></a>ADR-049 | Mach-O and PE/COFF come later | Superseded by ADR-064, then by ADR-077. Main writes programs for macOS on arm64 |
| <a id="adr-052"></a>ADR-052 | Debug data is stored beside the module | Superseded by ADR-064. Feature `debug`, later |
| <a id="adr-055"></a>ADR-055 | A module of v0 is converted only on request | Superseded by ADR-069. Nothing is left to convert |
| <a id="adr-058"></a>ADR-058 | The core stays closed, and a table says how Lyren is lowered to it | Superseded by ADR-064. ADR-075 returns to this idea with other classes |
| <a id="adr-060"></a>ADR-060 | A function has no suspension points | Superseded by ADR-064. Feature `async`, lowered, so the limit has no field |
| <a id="adr-061"></a>ADR-061 | A certificate is used by a split in the same block, and that split cannot trap | Feature `cert`, lowered. `split` cannot trap either |
| <a id="adr-064"></a>ADR-064 | All 30 features and twelve targets belong to v1 | Superseded by ADR-075 and ADR-077 as a condition. The designs remain |
| <a id="adr-065"></a>ADR-065 | Effects are open rows over 20 tokens, with variables and limits | Feature `effect_rows`, lowered. The front end checks its rows |
| <a id="adr-066"></a>ADR-066 | Each thread has its own state, and handles of threads, tasks and handlers are linear | Features `threads`, `channels`, `tls`, `async`, `handlers` and `state_regions`, lowered to foreign calls, atomics and state machines |
| <a id="adr-067"></a>ADR-067 | Collected references, exceptions and `fail` are three separate mechanisms | `gc` and `exceptions` are not used. `fail` is lowered to a tag in the results |
