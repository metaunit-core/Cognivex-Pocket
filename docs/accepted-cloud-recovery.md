# Current conflict: controlled cloud reception

Scope: the December 6, 2026 phone archive and the verified iPad/cloud archive only. This is not a general merge or conflict-resolution system.

## Preconditions

- Existing authenticated account and valid native synchronization metadata/approval.
- Native protection guard passes, including historical handoff verification. Unfinished recovery/reset transactions remain blocked.
- Existing conflict flag, valid common-baseline structure, unchanged local metadata, no unsubmitted input, and a safe page for reception.
- The current phone's three learning keys match the approved source. Its main entry checksum is pinned; auxiliary learning keys must match the approved cloud archive. Navigation may change but is preserved in the full local safety copy.
- Live cloud protocol 3 and rules verification, unchanged generation, revision 14, and the complete five-entry cloud data hash match the approved archive. The native transport verifies manifest, chunks, bytes, payload hash, entry checksums and complete backup checksum.
- Preview is read-only. Confirmation repeats the checks; no JSON selection or initialization is involved.

## Transaction

The existing load button offers confirmation only after the above narrow checks succeed. Native reception stores and reads back the complete local and remote archives, original core entries, original synchronization metadata and continuation control in the existing IndexedDB safety vault. The original phone JSON retains its complete video position/mode and local navigation.

Before writing, the native exclusive window verifies cloud head, local state, synchronization metadata, input and page guards. Native reception updates storage and application memory and restores the verified continuation. A fresh native backup verification and a final cloud-head comparison precede successful baseline binding. Only then can the corresponding conflict be completed. No historical reset/protection markers are deleted.

Failures preserve safety copies. A failure before any new local changes can roll back to the original data and navigation. If new learning or binding changes occur during verification, rollback must not overwrite them: retain the transaction journal and pause further operations. An interrupted transaction is not automatically restored on startup.

Repeated confirmed execution is rejected after completion. Subsequent ordinary save/load operations use the existing version checks. This recovery operation never uploads and never changes cloud or iPad data.

## User steps after approved publication

1. On the phone, return home, finish/save genuine pending input, and close settings.
2. Click **从云端接续**. If the approved-source checks pass, confirm the one recovery prompt.
3. Expect **接续成功，本次冲突已完成受控交接；手机原存档及学习位置已保存在同步安全副本中。** The cloud's completed relearning page should open.
4. Original phone archive: Settings → 学习数据保护 → 03 高级管理 → 本机运行模式与自动同步 → 同步安全副本（仅本机） → 同步前本机数据 → 导出所选同步安全副本. This exports the original complete phone backup; do not restore it during normal use.

If any live source/version differs, stop; do not clear flags, reinitialize, or override the precondition.

## Deferred stage-two regression requirement

A persistent `conflict` must not permanently block devices after data is proven identical or the user authorizes a verified version selection. Future in-app resolution must preserve both complete archives and historical protection evidence, recheck versions, update memory/storage and binding, then complete only the relevant conflict. Regression coverage must include identical data with a historical conflict flag, real divergent learning histories, changed source during confirmation, failed safety backup, concurrent changes, interrupted reception and repeated execution. No stage-two implementation is included here.
