# AtmoGraph: Week 2 NLP Pipeline

Backend NLP component of **AtmoGraph**, a supply-chain knowledge graph project (Neo4j + React/D3.js).

**Author:** [Jasim], Backend NLP Development
**Team:** Member 1 (Neo4j integration), Member 3 (Frontend)

---

## 1. Project purpose

The pipeline reads supply-chain news text and produces a structured CSV that Member 1 can use to match company nodes in the existing Neo4j database.

It does the following:

1. Reads news articles from a CSV file.
2. Splits each article into sentences (spaCy).
3. Detects supply-chain disruptions **sentence by sentence** using phrase rules (see section 6).
4. Searches each disruption sentence for company names from `sectivia-companies-clean.csv` and reuses the **existing company IDs**.
5. Uses spaCy Named Entity Recognition (NER) only as a second check: organisations that NER finds in a disruption sentence but that are **not** in our company list are kept with a blank ID and flagged for manual verification.
6. Stores the disruption sentence(s) as the `impact` of each company. A company only receives a disruption type from a sentence in which it is actually mentioned.
7. Saves the result as `extracted_news.csv` and runs validation checks on it.

**Not done on purpose:** the pipeline does **not** assign final risk levels and does **not** modify the Neo4j database. Both are left to Member 1.

---

## 2. Libraries used

| Library | Purpose |
|---|---|
| Python 3 (Anaconda) | Language and environment (pandas is included with Anaconda) |
| pandas | Reading and writing CSV files |
| spaCy 3.x | Sentence splitting and Named Entity Recognition |
| `en_core_web_sm` | spaCy's small English model |
| re (standard library) | Company-name matching with regular expressions |

Install (inside a Jupyter cell, as in the notebook):

```python
import sys
!{sys.executable} -m pip install spacy
!{sys.executable} -m spacy download en_core_web_sm
```

An internet connection is needed the first time this cell runs. If pandas is missing in your environment, also run `pip install pandas`.

---

## 3. Files in this folder

| File | Description |
|---|---|
| `NLP_Pipeline_final1.ipynb` | The pipeline notebook: loads the company/relations CSVs, runs spaCy checks, creates the test articles, detects disruptions, matches companies, exports `extracted_news.csv` and runs the validation checks |
| `extracted_news.csv` | Output for Member 1 (currently built from test articles only) |
| `news_articles.csv` | Test news articles. **Created by the notebook** (see section 4) |
| `sectivia-companies-clean.csv` | Company reference list (Week 1, unchanged) |
| `sectivia-relations-clean.csv` | Supplier relationships (Week 1, unchanged) |
| `README_final.md` | This file |

`sectivia-companies-clean.csv` and `sectivia-relations-clean.csv` must be in the same folder as the notebook, because the first cell reads them.

---

## 4. Dataset information

- **Companies:** `sectivia-companies-clean.csv`: 382 companies. Columns: `id, ticker, name, exchange, country, sector, segment, listed, relations`. Used as the reference list for matching (the `name` column only). Company IDs are never changed or invented.
- **Known data issue:** in the Week 1 company file the record with ID `de` has the truncated name `Deere &`. The source CSV is left unchanged; the notebook uses the full name `Deere & Company` as the display name for this one record (`DISPLAY_NAME_OVERRIDES`).
- **Relations:** `sectivia-relations-clean.csv`: 556 supplier → customer rows. Loaded in the first cell, not needed for matching in Week 2.
- **Disruption dataset:** `supply_chain_disruption_recovery.csv` (100,000 records) is **not used** in this pipeline.
- **News articles:** the notebook writes `news_articles.csv` with 9 short **synthetic test articles (A001 to A009)**. They are **not real news**, and `news_source` is set to `Sample Wire (test data)`. They are regression/test fixtures covering the disruption types, one article with no disruption (A009), and companies that are not matched to our list (Ford, TSMC).

  **Every row in the current `extracted_news.csv` comes from these test articles. Do not load it into the production graph as real events.**

  To use real news, replace the articles with real ones using the same columns: `article_id, news_source, article_date, headline, text`.

---

## 5. How company matching works

- Each company `name` in the reference list is normalised: lower-case, punctuation removed, and legal suffixes at the end removed (`inc`, `corp`, `corporation`, `company`, `co`, `ltd`, `limited`, `plc`, `holdings`, `holding`).
- Each disruption sentence is searched for these names (case-insensitive, whole-word, longer names first so overlapping matches are avoided). A match returns the existing `company_id` and the dataset name.
- Only the company **name** is used. Tickers (for example `A`, `F`) are intentionally not used for text matching, because they would match ordinary words.
- NER (`ORG` entities) is used only to find organisations that are **not** in the company list. These get a blank `company_id` and are flagged `unmatched_manual_check`.
- Because the dictionary match is exact on the normalised name, a company written differently in the text than in our list (for example a short name vs. a longer legal name, or an abbreviation such as TSMC) will come out as unmatched.

---

## 6. Disruption types detected

Semiconductor shortage, Factory shutdown, Port strike, Transportation delay, Natural disaster, Production disruption, Material shortage.

Detection is **phrase and rule based** (see `DISRUPTION_RULES` in the notebook). Each type has a list of multi-word phrases (for example `chip shortage`, `suspended operations`, `rail congestion`, `paused production`). A sentence gets a type if it contains one of the phrases. A sentence can have more than one type.

Note on the notebook: an earlier, simpler `DISRUPTION_RULES` / `detect_disruptions` is defined in an exploration cell. The later matching cell defines them again, and **that later version is the one used for the output**.

---

## 7. How to run the notebook

1. Put all files from section 3 in one folder (for example `AtmoGraph_NLP`).
2. Open **Anaconda Navigator** → **Jupyter Notebook** and open that folder.
3. Open `NLP_Pipeline_final1.ipynb`.
4. Menu: **Kernel → Restart Kernel and Run All Cells**.
5. When it finishes, `news_articles.csv` and `extracted_news.csv` are created or overwritten in the same folder. The last cell prints PASS/FAIL for each validation check and stops with an error if any check fails.

---

## 8. Expected output: `extracted_news.csv`

One row per affected company per article.

| Column | Meaning |
|---|---|
| `company_id` | Existing ID from `sectivia-companies-clean.csv`. **Blank** if there is no reliable match. |
| `company_name` | Dataset name if matched, otherwise the name as found in the text. |
| `disruption_type` | One or more disruption types, separated by `;`. |
| `impact` | Sentence(s) from the article in which the company is mentioned together with a disruption. |
| `news_source` | Source of the article. |
| `article_date` | Article date. |
| `original_news_text` | Full article text. |
| `extraction_confidence` | Rule-based score: **0.85** or **0.40**. It is **not** a statistical probability. |
| `verification_status` | See below. |

**verification_status values**

| Value | Confidence | Meaning |
|---|---|---|
| `needs_review` | 0.85 | Company found in the text by name and matched to an existing `company_id`. Kept as `needs_review` (not fully trusted) because the extraction is rule based, so a quick manual check is advised. |
| `unmatched_manual_check` | 0.40 | Organisation found by NER in a disruption sentence but **not in our company list**. `company_id` is blank. |

The current pipeline does not produce an `auto_matched` status or the confidence values 0.95 and 0.80. Those belonged to an earlier version that required both NER and name search to agree.

**Test result on the 9 synthetic test articles:** 16 affected-company rows across 8 articles.

- 14 rows are matched to a company ID (`needs_review`, 0.85).
- 2 rows are unmatched (`unmatched_manual_check`, 0.40): **Ford** (A001) and **TSMC** (A008).
- A009 (no disruption) produces no rows.
- Validation: the last notebook cell checks the required columns and order, that every non-blank company ID exists in the company list, that blank IDs are flagged for manual check, no duplicate company/article rows, no empty impact, disruption or company-name cells, and that the `de` record uses the full name `Deere & Company`. All checks passed on this run.

These are pipeline test results on synthetic data, not real-world validation.

---

## 9. Using the CSV in Neo4j (for Member 1)

The NLP pipeline does not touch the database. This is only an example of how Member 1 can use the file. Label and property names must be adjusted to the real database schema.

1. Copy `extracted_news.csv` into the Neo4j `import` folder.
2. Rows with a blank `company_id` should not be matched automatically. Review them manually first.
3. Example Cypher:

```cypher
LOAD CSV WITH HEADERS FROM 'file:///extracted_news.csv' AS row
WITH row WHERE row.company_id <> ''
MATCH (c:Company {id: row.company_id})
RETURN c.id, row.disruption_type, row.impact, row.verification_status
LIMIT 25;
```

Every row with a company ID currently has the status `needs_review`, so filtering on `verification_status` is only useful to exclude `unmatched_manual_check` rows (the `company_id <> ''` filter above already does this). From here Member 1 decides how to store the disruption information and update risk states.

**For Member 3 (frontend):** `company_id`, `disruption_type` and `impact` can be shown in the supplier details panel once Member 1 has loaded them into the graph.

---

## 10. Known limitations

- **Sentence-level only.** A company gets a disruption only from sentences that mention it. If the company is named in one sentence and the disruption is described in another, that company is not extracted. Example: in A003 the port strike sentence names no company, so the `Port strike` type does not appear in the output at all, and FedEx, UPS and Tesla only receive `Transportation delay`. Similarly, Nvidia and AMD (A008) get no row because their sentence contains no disruption phrase.
- **Only listed or NER-detected companies are found.** A company that is not in our list and is not tagged as an organisation by spaCy's small model is missed. Example: Rivian (A006) does not appear in the output.
- **Exact-name matching.** Names must match our company list after normalisation (section 5). Names written differently from the list come out as `unmatched_manual_check`, as with Ford and TSMC in the test run. Check how these companies are named in `sectivia-companies-clean.csv` and decide whether aliases should be added.
- **Case-insensitive name search.** Very short or very common company names may match ordinary words and need manual review.
- **Keyword/phrase rules.** Unusual wording can be missed or mislabelled. Example: "demand for automotive chips ... far above supply" is labelled `Material shortage`, not `Semiconductor shortage`.
- **Downstream companies.** A company mentioned in a disruption sentence receives that sentence's disruption type even when it is a customer rather than the source of the problem (for example Apple and Amazon in A002 get `Factory shutdown`).
- **Unmatched organisations are not verified as companies.** NER can tag organisations that are not companies; these are always flagged for manual check.
- Tickers are intentionally not used for text matching.
- Only English text is supported.
- Tested only on 9 synthetic articles. The team fictional disruption dataset was not included among the files supplied for this edit, so it has not yet been run through this notebook. Real-world or team-dataset performance must be tested separately.
