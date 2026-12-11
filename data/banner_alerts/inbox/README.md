# Banner alert inbox

Put new MRWA banner alert PDFs here (Red, Amber, Grey, Blue or Purple), keeping the
file name MRWA sends them with – the script reads the colour, incident number and date
from it.

Then, from the project folder:

```bash
python3 scripts/banner_alerts.py add      # file everything in this folder
python3 scripts/banner_alerts.py review   # alerts whose TC relevance needs checking
```

Filed alerts go to `public/library/alerts-data/` (what the app shows) and are removed
from this folder. Anything left here after `add` needs a person to look at it – the
script prints why (no incident number, or a different file for an incident already filed).
