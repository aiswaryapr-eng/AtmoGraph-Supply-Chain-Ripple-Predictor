LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row

WITH row
WHERE row.company_id IS NOT NULL

MATCH (c:Company {id: row.company_id})

MATCH (d:Disruption {
    id: 'DISR_' + replace(row.article_date, '-', '_')
})

MERGE (c)-[r:HAS_DISRUPTION]->(d)

SET r.disruption_type = row.disruption_type,
    r.impact = row.impact,
    r.extraction_confidence = toFloat(row.extraction_confidence),
    r.verification_status = row.verification_status,
    r.company_name_from_nlp = row.company_name,
    r.article_date = row.article_date

RETURN c.name AS Company,
       d.id AS Disruption_Event,
       r.disruption_type AS Disruption_Type,
       r.verification_status AS Status;

MATCH ()-[r:HAS_DISRUPTION]->()
RETURN count(r) AS Total_Disruption_Relationships;

MATCH (c:Company)
RETURN count(c) AS Total_Companies;

MATCH ()-[r:SUPPLIES_TO]->()
RETURN count(r) AS Total_Supply_Chain_Relationships;

MATCH (c:Company)
RETURN count(c) AS Total_Companies,
       count(c.risk) AS Companies_With_Risk,
       collect(DISTINCT c.risk) AS Existing_Risk_Values;

MATCH (c:Company)-[r:HAS_DISRUPTION]->(:Disruption)
WHERE r.verification_status = 'needs_review'

WITH DISTINCT c
SET c.risk = 'under_review'

RETURN count(c) AS Companies_Updated,
       collect(c.name) AS Updated_Companies;

MATCH (c:Company)
RETURN count(c) AS Total_Companies,
       count(c.risk) AS Companies_With_Risk,
       count(CASE WHEN c.risk = 'under_review' THEN 1 END) AS Under_Review,
       collect(DISTINCT c.risk) AS Risk_Values;