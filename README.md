# American Football Tendency Generator

A lightweight browser app that ingests a HUDL-style CSV export and generates play-calling tendencies by:

- **Down**
- **Distance bucket** (short/medium/long)
- **Field position bucket** (coming out, between 20s, high red zone, low red zone)

## Run locally

Because this is a static app, you can run:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Expected CSV columns

The parser supports flexible naming and looks for equivalents of:

- Down
- Distance / To Go / Yards To Go
- Yard Line / Field Position / Ball On
- Play Type
- Yards Gained

A sample file is included as `sample-hudl.csv`.

## What it generates

For any selected game situation, the app outputs:

- Total matched plays
- Top tendency play type
- Explosive-play count (12+ yards)
- Tendency table with count, percentage, and average yards per play type
