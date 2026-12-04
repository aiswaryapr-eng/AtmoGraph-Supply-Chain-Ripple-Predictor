# AtmoGraph – Supply Chain Ripple Effect Predictor

# Week 3 – NLP Pipeline Development and Disruption Information Extraction

## 1. Overview

Week 3 focuses on developing a Natural Language Processing (NLP) pipeline to identify, extract and classify supply chain disruptions from news articles and textual data.

The main objective is to convert unstructured news information into structured and meaningful data that can be integrated into the existing Neo4j supply chain graph and subsequently used for Graph Neural Network (GNN) development.

The NLP pipeline will help identify companies affected by supply chain disruptions and extract relevant information about the events.

## 2. Objectives

- Develop an NLP pipeline for processing news articles.
- Identify organizations and company names from textual information.
- Match extracted company entities with the existing company dataset.
- Detect and classify supply chain disruption events.
- Extract relevant disruption details.
- Validate extracted information and maintain data quality.
- Generate structured disruption datasets for Neo4j integration.
- Prepare disruption-related features for GNN development.

## 3. NLP Pipeline Workflow

### Step 1: News Data Collection and Input Preparation

Use the available extracted news dataset as the primary input for NLP processing.

Activities:
- Load the extracted news CSV dataset.
- Examine article content and available metadata.
- Identify relevant text columns.
- Check the dataset structure and data types.
- Identify missing or incomplete article information.

### Step 2: Text Preprocessing

Prepare the news article content for NLP processing.

Activities:
- Remove unnecessary characters and formatting noise.
- Normalize text and standardize its format.
- Handle missing or empty text values.
- Remove irrelevant textual elements where appropriate.
- Prepare cleaned text for entity recognition and disruption extraction.

### Step 3: Named Entity Recognition (NER)

Identify company names and relevant organizations mentioned in the news articles.

Activities:
- Apply Named Entity Recognition techniques.
- Identify organization-related entities.
- Extract company names from article content.
- Separate relevant company entities from unrelated organizations.
- Preserve the original article information for reference.

### Step 4: Company Entity Matching

Match the extracted company names with the existing cleaned company dataset.

Input dataset: `sectivia-companies-clean.csv`

Activities:
- Compare extracted company names with available company records.
- Apply appropriate entity-matching techniques.
- Retrieve corresponding company IDs.
- Handle spelling variations and alternative company names where supported.
- Identify unmatched and ambiguous company records.
- Maintain matching status for each identified company.

### Step 5: Supply Chain Disruption Detection

Identify news articles that describe potential supply chain disruptions.

Activities:
- Analyze article text for disruption-related information.
- Identify relevant disruption events.
- Distinguish supply chain disruptions from unrelated business news.
- Identify companies potentially affected by each event.
- Extract relevant information only when supported by the article.

### Step 6: Disruption Information Extraction

Extract structured information from identified disruption-related articles.

Target information includes:
- Article ID
- Company ID
- Company name
- Disruption type
- Disruption description
- Impact or severity
- Event date
- News source
- Verification status

The extracted information should retain a connection to its original news article for traceability.

### Step 7: Disruption Classification

Classify identified disruption events into meaningful categories.

Potential categories include:
- Natural disasters
- Factory shutdowns
- Transportation and logistics disruptions
- Supplier-related disruptions
- Production delays
- Material shortages
- Operational disruptions
- Other relevant supply chain events

Classification should be based on the available textual evidence.

### Step 8: Impact Identification

Analyze the available article information to identify the potential impact of each disruption.

Activities:
- Identify the companies directly affected.
- Extract reported operational impacts.
- Identify production or transportation interruptions.
- Capture severity information when explicitly available.
- Distinguish reported impacts from inferred or uncertain impacts.

### Step 9: Data Validation and Quality Checks

Validate the extracted NLP results before preparing them for graph integration.

Activities:
- Check for missing values.
- Identify duplicate article-company records.
- Validate company IDs against the cleaned company dataset.
- Identify unmatched company entities.
- Flag ambiguous entity matches.
- Check disruption classifications.
- Maintain verification status.
- Preserve records requiring manual review.

Unverified information must not be treated as confirmed real-world disruption data.

### Step 10: Structured Dataset Generation

Convert the processed NLP results into structured CSV files.

Expected outputs:

**1. `nlp_disruption_results.csv`**

Contains the extracted disruption information, including company identifiers, disruption categories, descriptions, impacts, event dates, sources and verification status.

**2. `gnn_disruption_features.csv`**

Contains structured disruption-related features associated with company identifiers for subsequent graph feature preparation and GNN development.

### Step 11: Notebook Implementation and Testing

Implement the complete NLP workflow in the existing Jupyter Notebook.

Activities:
- Continue the existing NLP notebook.
- Organize the processing stages into separate sections.
- Implement reusable Python functions where appropriate.
- Execute the notebook from beginning to end.
- Resolve execution errors.
- Validate the generated output files.
- Document the processing results and limitations.

## 4. Technologies and Tools

The following technologies and tools may be used:
- Python
- Jupyter Notebook
- Pandas
- NumPy
- Natural Language Processing (NLP)
- Named Entity Recognition (NER)
- spaCy or other suitable NLP libraries
- Regular Expressions
- CSV Data Processing

The selection of NLP techniques should depend on the available dataset and project requirements.

## 5. Input Datasets

The NLP pipeline uses the following existing files:

| Dataset | Purpose |
|---|---|
| `extracted_news.csv` | News articles and textual information for disruption identification |
| `sectivia-companies-clean.csv` | Company information for entity matching and ID retrieval |
| `NLP_Pipeline(1).ipynb` | Existing notebook containing previous NLP implementation and validation work |

## 6. Expected Deliverables

The following files are expected after completing Week 3 NLP development:

| Output File | Description |
|---|---|
| `NLP_Pipeline_Week3_Completed.ipynb` | Complete and tested NLP implementation |
| `nlp_disruption_results.csv` | Structured disruption extraction results |
| `gnn_disruption_features.csv` | Disruption-related features prepared for GNN development |

## 7. Integration with Neo4j

The structured NLP output will be used in the next stage of backend development.

The extracted disruption information will support:
- Identifying affected companies in the existing Neo4j graph.
- Creating or updating Disruption nodes.
- Establishing relationships between companies and disruption events.
- Connecting disruption information with existing supply chain relationships.
- Supporting downstream supply chain impact analysis.

Company IDs must be consistent with the existing Neo4j company records.

## 8. Preparation for Graph Neural Network (GNN)

The structured disruption features will serve as additional input for GNN development.

Potential applications include:
- Identifying companies affected by upstream disruptions.
- Analyzing supplier-customer dependencies.
- Understanding disruption propagation through the supply chain network.
- Preparing company-level disruption features.
- Supporting downstream delay prediction when suitable historical delay labels are available.

The generated features must be compatible with the existing company node and relationship datasets.

## 9. Data Accuracy and Verification

Data accuracy is essential throughout the NLP workflow.

- Do not generate fictional disruption events.
- Do not invent company IDs or company matches.
- Do not assume missing event dates or impacts.
- Keep uncertain records flagged for manual verification.
- Preserve the original article source information.
- Distinguish sample data from verified real-world events.
- Maintain traceability between extracted records and their source articles.

## 10. Week 3 Expected Outcome

At the end of Week 3, the project aims to have a structured and tested NLP pipeline capable of processing news articles, identifying relevant company entities, extracting supply chain disruption information, classifying disruption events and generating structured datasets.

These outputs will provide the necessary disruption information for subsequent Neo4j graph integration and GNN-based supply chain disruption analysis.

**Current Status:** Week 3 NLP pipeline development, disruption extraction, validation and GNN feature preparation are in progress.
