# GBM Nexus

A local, open-source learning workspace for exploring glioblastoma (GBM) research. Compare a published paper with a trial registration, keep a reading list and explore how an image mask changes across slices.

**Research and education only.** The illustration is synthetic. The app has no patient upload, diagnosis, treatment selection or trained detection model. Source records have not undergone independent scientific review.

## Run locally

Use Python 3.11 or newer and a modern browser. The application has zero third-party package dependencies. On Windows, double-click **start.cmd** in the project folder. Alternatively, from a terminal in this folder, run the following command.

```sh
python app.py
```

On Windows you can also use `py -3 app.py`. On macOS or Linux, use `python3 app.py`. Open [the local dashboard](http://127.0.0.1:8765/) if your browser does not open automatically. Keep the terminal open and press Ctrl+C there to stop the server. The server listens on your computer's loopback address. It is intended for local use.

## Your first ten minutes

1. **Research radar** opens with five hand-written examples linked to real sources. Search for `CheckMate`. The two matches point to a [registry entry](https://clinicaltrials.gov/study/NCT02017717) describing a planned study and a [published report](https://europepmc.org/article/MED/32437507) describing what the authors observed. Open both. Can you find the trial ID in the paper?
2. **Save a paper** with the bookmark icon. Open Saved and reload the page. Your browser keeps a snapshot of the card in local storage. Remove it with the same icon. Check the linked source for updates.
3. **Imaging lab** starts at slice 16. A slice is a flat cross section through a volume. A mask is a map of selected pixels. Toggle the reference mask, then move to slice 23. The marked region disappears even though the volume is the same. This illustrates why one empty slice tells you so little about the whole volume.
4. **Fetch latest** on Research radar requests up to 12 Europe PMC records with glioblastoma in the title and 12 ClinicalTrials.gov records matching the condition. Search and filters operate on the displayed collection. Select **Show examples** to return to the tutorial.

## How the pieces fit

| File | What to look for |
| --- | --- |
| [app.py](app.py) | Starts the Python web server. A browser request for `/` loads the page. A POST to `/refresh` asks for a new set of sources. |
| [research.py](research.py) | Turns two different source formats into one card format. Start at `card()`, then read `recent_papers()` and `recent_trials()`. |
| [web/index.html](web/index.html) | Defines the page, tabs, controls and reusable card template. |
| [web/style.css](web/style.css) | Controls typography, layout, colors and the mobile view. |
| [web/app.js](web/app.js) | Runs in the browser and handles search, filtering, refreshing and bookmarks. |
| [web/viewer.js](web/viewer.js) | Draws the synthetic slice and computes the mask from the slice number. |
| [tests/test_research.py](tests/test_research.py) | Simulates source responses so you can check the logic offline. |

**First Python exercise.** Find `LIMIT = 12` in `research.py`. Change it to 3, restart the server and click Fetch latest. Predict the maximum number of cards before you try it. Each source can return three cards, so you should see at most six. Restore 12 and restart when done.

## Sources and limitations

- [Europe PMC](https://europepmc.org/) supplies bibliographic metadata. The app uses MED records, shows a title and first publication date when available, checks ID consistency and links to the original record. Future issue dates can occur. Abstracts and full text stay at the source.
- [ClinicalTrials.gov](https://clinicaltrials.gov/about-site/terms-conditions) is a U.S. government database. The live view selects the brief title, NCT identifier and last update posting date, labels the fields, links to the study and displays the database processing date. Example cards use editorial descriptions. A registry update can be administrative. Verify current details in the registry.
- Results are a limited sample, sorted by publication or registry update date. Successful refreshes are cached in memory for one minute. Loading the dashboard starts with examples. Search terms and saved cards stay in your browser. Fetching recent records sends fixed public queries to both providers.
- Identifier checks cannot establish whether a scientific claim is accurate. Review the original source, corrections and any retractions. Coverage, study quality and scientific conclusions require human review.

## Test and contribute

Run the offline tests from the project root.

```sh
python -m unittest discover -s tests -v
```

Researcher feedback, reproducible bug reports, accessible design improvements and tests are welcome. When suggesting a dataset, share its public landing page, citation, license and access requirements. Keep private or identifiable information, medical files, credentials and patient records out of issues and pull requests. Use synthetic examples for debugging.

Original code is licensed under [Apache 2.0](LICENSE). Third-party data and publications retain their respective terms.
