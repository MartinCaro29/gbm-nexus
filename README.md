# GBM Nexus

A local, open-source learning workspace for exploring glioblastoma (GBM) research. Compare a published paper with a trial registration, keep a reading list and explore how an image mask changes across slices.

**Research and education only.** Version 0.2 includes one optional public brain MRI and a synthetic practice volume. The overlay comes from the dataset. The app has no patient upload or trained tumor detector. Independent scientific review is pending.

## Run locally

Use Python 3.11 or newer and a modern browser. On a new Windows x64 installation, open a terminal in this folder and run the following once to enable both the real MRI and local model. If the assets are already installed, skip to **start.cmd**.

```sh
py -3 setup_local.py --mri --model
```

You can install either component separately using its flag. The setup checks pinned downloads, puts the data, runtime and model in `%LOCALAPPDATA%\GBMNexus`, and creates an isolated Python environment for NiBabel and NumPy. The model alone is about 2.5 GB. The local server, source list and synthetic exercise run with the standard library. The automated model runtime setup targets Windows x64 with Vulkan.

On Windows, double-click **start.cmd**. Alternatively, from a terminal in this folder, run the following command.

```sh
python app.py
```

On Windows you can also use `py -3 app.py`. On macOS or Linux, use `python3 app.py`. Open [the local dashboard](http://127.0.0.1:8765/) if your browser does not open automatically. Keep the terminal open and press Ctrl+C there to stop the server. The server listens on your computer's loopback address. It is intended for local use.

## Your first ten minutes

1. **Research radar** opens with five hand-written examples linked to real sources. Search for `CheckMate`. The two matches point to a [registry entry](https://clinicaltrials.gov/study/NCT02017717) describing a planned study and a [published report](https://europepmc.org/article/MED/32437507) describing what the authors observed. Open both. Can you find the trial ID in the paper?
2. **Save a paper** with the bookmark icon. Open Saved and reload the page. Your browser keeps a snapshot of the card in local storage. Remove it with the same icon. Check the linked source for updates.
3. **Imaging lab** opens at axial slice 69 of 155 with the real example installed. A slice is a flat cross section through a 3D volume. A mask is a map of selected pixels. Turn the purple mask off, switch from FLAIR to T1 + contrast, and turn the mask back on. The tissue looks different but the marked area in that slice stays in the same place. Try coronal (front view) and sagittal (side view). Each plane starts at its largest marked area. For the original exercise choose Synthetic, then move from slice 16 to 23.
4. **Fetch latest** on Research radar requests up to 12 Europe PMC records with glioblastoma in the title and 12 ClinicalTrials.gov records matching the condition. Search and filters operate on the displayed collection. Select **Show examples** to return to the tutorial.
5. **Info mode** explains the controls and underlined terms. Hover or use Tab to focus them. Press Escape to dismiss a tip. The browser remembers whether you want the tips.
6. Expand **Paper summary** on the CheckMate example. Compare the finding against **Check selected source sentences**. Look for the main outcome, then ask whether the evidence supports a breakthrough. Compare this with **Trial overview**, which only describes plans.
7. **Export a briefing.** Bookmark both CheckMate examples. Open **Saved → Export briefing**. Choose one paper and one trial from all saved sources, even if your current search hides one. Edit the starter notes or write your own for new records. Mark the source check only if you reviewed both originals today. Click **Download Markdown** and open the dated `.md` file in a text editor. Edits apply to this download only.

The browser builds the file locally from saved snapshots. **First observed** means the app has one version of the trial. The record history link lets you compare earlier versions yourself. A registry posting date alone cannot establish what changed.

## What powers the explorer

The example is case `UPENN-GBM-00002_11` from Spyridon Bakas and colleagues' [UPENN-GBM collection on TCIA](https://doi.org/10.7937/TCIA.709X-DN49), accessed through the [MedOtter NIfTI mirror](https://huggingface.co/datasets/MedOtter/UPENN-GBM/tree/662f85bd477f2f6306c0702d2e44301b716ae45c) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [dataset paper](https://www.nature.com/articles/s41597-022-01560-7) for acquisition and annotation details.

The sample contains two aligned MRI volumes and the corresponding manually corrected label map. A NIfTI file holds the grid and its position in space. Python checks both before overlaying anything. It reorients the grids into right/anterior/superior order, scales brightness for display, combines nonzero labels into one mask and compresses the result. The 240 × 240 × 155 grid has 1 mm spacing. The overlay includes different kinds of tissue changes. Its area cannot be read as a count of cancer cells. The image is a teaching display and lacks clinical orientation markers.

## How to read a summary

On expansion Python requests the public abstract or trial description by ID. The free [Qwen3-4B-Instruct-2507 model](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507) runs locally using [Unsloth's compressed version](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF) and [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13552). No paid inference key is needed. A temporary prompt is removed after inference. Results are cached in server memory by source ID and clock hour.

During testing, free-form paraphrasing changed a percentage into a time period. The model now selects numbered sentences. Python checks the numbers, uses available section headings to constrain selections and preserves certain explicit negative findings. The five starter records have additional plain-English editorial notes. Other records show selected original sentences, which can still be technical or omit important context. The third section discusses the contribution or limitations. Breakthrough status needs expert review.

Missing text, flagged publication notices and unusable model selections can prevent a summary. Follow the source link in that case. A trial plan cannot establish an outcome. Keep these reading aids local and check the applicable publication terms before sharing any source text.

## How the pieces fit

| File | What to look for |
| --- | --- |
| [app.py](app.py) | Starts the Python web server. A browser request for `/` loads the page. A POST to `/refresh` asks for a new set of sources. |
| [research.py](research.py) | Turns two different source formats into one card format. Start at `card()`, then read `recent_papers()` and `recent_trials()`. |
| [web/index.html](web/index.html) | Defines the page, tabs, controls and reusable card template. |
| [web/style.css](web/style.css) | Controls typography, layout, colors and the mobile view. |
| [web/app.js](web/app.js) | Runs in the browser and handles search, filtering, refreshing and bookmarks. |
| [setup_local.py](setup_local.py) | Downloads the sample and free model with file integrity checks. |
| [prepare_mri.py](prepare_mri.py) | Uses NiBabel and NumPy to align the display axes and check the mask grid. |
| [web/viewer.js](web/viewer.js) | Turns a position in the 3D grid into a 2D picture and optional overlay. |
| [summaries.py](summaries.py) | Checks source identity and converts a model's sentence choices into a structured reading aid. |
| [web/learning.js](web/learning.js) | Adds hover explanations and collapsible summaries. |
| [web/briefing.mjs](web/briefing.mjs) | `openBriefing` fills the form, `formatBriefing` writes the text and `download` saves it in the browser. |
| [tests/test_research.py](tests/test_research.py) | Simulates source responses so you can check the logic offline. |
| [tests/test_summaries.py](tests/test_summaries.py) | Checks what happens when evidence is missing, negative or selected from the wrong section. |
| [tests/test_mri.py](tests/test_mri.py) | Uses small, invented 3D images to check the order of the slices and reject misplaced overlays. |

**First Python exercise.** Find `LIMIT = 12` in `research.py`. Change it to 3, restart the server and click Fetch latest. Predict the maximum number of cards before you try it. Each source can return three cards, so you should see at most six. Restore 12 and restart when done.

## Sources and limitations

- [Europe PMC](https://europepmc.org/) supplies bibliographic metadata and abstracts on demand. The app uses MED records, shows a title and first publication date when available, checks ID consistency and links to the original record. Future issue dates can occur.
- [ClinicalTrials.gov](https://clinicaltrials.gov/about-site/terms-conditions) is a U.S. government database. The live view selects the brief title, NCT identifier and last update posting date, labels the fields, links to the study and displays the database processing date. Example cards use editorial descriptions. A registry update can be administrative. Verify current details in the registry.
- Results are a limited sample, sorted by publication or registry update date. Successful refreshes are cached in memory for one minute. Loading the dashboard starts with examples. Search terms and saved cards stay in your browser. Fetching recent records sends fixed public queries to both providers.
- Identifier checks cannot establish whether a scientific claim is accurate. Review the original source, corrections and any retractions. Coverage, study quality and scientific conclusions require human review.

## Test and contribute

Run the offline tests from the project root.

```sh
python -m unittest discover -s tests -v
```

If Python cannot find NiBabel or NumPy, it skips the two MRI tests. After installing the MRI example, use this PowerShell command to run all 15 tests with the project's imaging tools.

```powershell
& "$env:LOCALAPPDATA\GBMNexus\imaging-env\Scripts\python.exe" -m unittest discover -s tests -v
```

Run the separate export checks with `node --test tests/briefing.test.mjs` if Node.js is installed.

Researcher feedback, reproducible bug reports, accessible design improvements and tests are welcome. When suggesting a dataset, share its public landing page, citation, license and access requirements. Keep private or identifiable information, medical files, credentials and patient records out of issues and pull requests. Use synthetic examples for debugging.

Original code is licensed under [Apache 2.0](LICENSE). Third-party data and publications retain their respective terms.
