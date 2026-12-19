"""Read public bibliographic metadata and construct links from checked identifiers."""

import json
import re
from datetime import date, datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen

EUROPE_PMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
TRIALS = "https://clinicaltrials.gov/api/v2"
LIMIT = 12


def fetch_json(endpoint, **parameters):
    url = endpoint + ("?" + urlencode(parameters) if parameters else "")
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "GBM-Nexus/0.1"})
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def card(identifier, title, published="", note=""):
    if re.fullmatch(r"NCT[0-9]{8}", identifier):
        kind = "Trial"
        url = f"https://clinicaltrials.gov/study/{identifier}"
    elif re.fullmatch(r"[1-9][0-9]{0,8}", identifier):
        kind = "Paper"
        url = f"https://europepmc.org/article/MED/{identifier}"
    else:
        raise ValueError("Unexpected source ID")
    if not title.strip():
        raise ValueError("Missing title")
    return dict(id=identifier, kind=kind, title=title.strip(), date=published, url=url, note=note)


# Short editorial labels and reading prompts. Follow the links for original records.
EXAMPLES = [
    card("35906241", "The UPenn-GBM cohort and its brain MRI dataset", "2022",
         "Dataset paper. Check which scans come with region outlines before comparing images."),
    card("NCT02017717", "CheckMate 143 · Nivolumab and bevacizumab in glioblastoma",
         note="Registry entry. Compare the planned study design with the published paper below."),
    card("32437507", "CheckMate 143 randomized trial in recurrent glioblastoma", "2020",
         "Trial report. Look for the main outcome and the comparison between groups."),
    card("NCT02852655", "Pembrolizumab around surgery for recurrent glioblastoma",
         note="Registry entry. Identify the question the researchers planned to answer."),
    card("39737895", "Immunotherapy before surgery in recurrent glioblastoma", "2024",
         "Expansion cohort. Consider what a study with one treatment group can establish."),
]


def recent_papers():
    result = fetch_json(EUROPE_PMC, query="TITLE:glioblastoma AND SRC:MED sort_date:y",
                        format="json", pageSize=LIMIT)
    cards = []
    for paper in result["resultList"]["result"]:
        if paper["source"] != "MED" or paper["id"] != paper["pmid"]:
            raise ValueError("Source and PubMed identifiers disagree")
        cards.append(card(paper["pmid"], paper["title"], paper.get("firstPublicationDate") or ""))
    return cards, ""


def recent_trials():
    processed = fetch_json(TRIALS + "/version")["dataTimestamp"]
    datetime.fromisoformat(processed)
    parameters = {"query.cond": "glioblastoma", "fields": "NCTId,BriefTitle,LastUpdatePostDate",
                  "sort": "LastUpdatePostDate:desc", "pageSize": LIMIT}
    result = fetch_json(TRIALS + "/studies", **parameters)
    cards = []
    for study in result["studies"]:
        protocol = study["protocolSection"]
        identity = protocol["identificationModule"]
        if not identity["nctId"].startswith("NCT"):
            raise ValueError("Missing registry ID")
        updated = protocol.get("statusModule", {}).get("lastUpdatePostDateStruct", {}).get("date", "")
        cards.append(card(identity["nctId"], identity["briefTitle"], updated))
    return cards, processed


def refresh():
    records = {}
    failures = []
    processed = ""
    for name, reader in [("Europe PMC", recent_papers), ("ClinicalTrials.gov", recent_trials)]:
        try:
            rows, timestamp = reader()
            for row in rows:
                if row["date"]:
                    date.fromisoformat(row["date"])
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            failures.append(name)
            continue
        for row in rows:
            records[row["id"]] = row
        if timestamp:
            processed = timestamp
    newest = sorted(records.values(), key=lambda row: row["date"], reverse=True)
    return dict(records=newest, failures=failures, processed=processed,
                fetched=datetime.now(timezone.utc).isoformat(timespec="minutes"))
