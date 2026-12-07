# What size the portal's preview pictures are

Puzzle Preview holds a 100 by 100 pixel space for each preview before the picture arrives (#1417), and never changes it (#1543). It
fits a picture inside that space, so a square one fills it.

## Method

Read 2026-12-03, logged out, 13 requests, 5 seconds apart: the portal start page (34 puzzle ids), then the puzzle page and the
preview picture of 6 of them, spread through the list.

| Puzzle | Format | Picture, pixels | Height shown at 100 wide |
|---|---|---|---|
| `000UBI` | PNG | 540 x 540 | 100 |
| `000TYN` | PNG | 473 x 140 | 30 |
| `0003N8` | GIF | 924 x 898 | 97 |
| `000TBM` | PNG | 800 x 800 | 100 |
| `000VOZ` | PNG | 662 x 594 | 90 |
| `000VCV` | PNG | 832 x 832 | 100 |

## Verdict

Mostly square or a little wider than tall, so a square space suits them. None of the six was taller than wide.
