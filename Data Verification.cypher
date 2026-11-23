// 1. Verify total companies
MATCH (n:Company)
RETURN count(n) AS Total_Companies;

// 2. Verify total supply chain relationships
MATCH ()-[r:SUPPLIES_TO]->()
RETURN count(r) AS Total_Relationships;

// 3. Verify NLP company IDs
UNWIND [
'gm','txn','intc','amzn','aapl','ups','fdx',
'tsla','cat','de','boeing','xom','cvx'
] AS company_id
OPTIONAL MATCH (c:Company {id: company_id})
RETURN company_id,
       c IS NOT NULL AS Found,
       c.name AS Company_Name;

// 4. Test access to the NLP CSV file
LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row
RETURN row.company_id,
       row.company_name,
       row.disruption_type
LIMIT 5;

// 5. Verify existing constraints
SHOW CONSTRAINTS;

LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row
RETURN keys(row) AS CSV_Columns
LIMIT 1;

LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row
RETURN linenumber() AS Row_Number,
       row.company_id,
       row.company_name,
       row.disruption_type,
       row.article_date,
       row.verification_status
ORDER BY Row_Number;

LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row
RETURN row.company_name,
       row.disruption_type,
       row.original_news_text,
       row.impact,
       row.extraction_confidence,
       row.article_date,
       row.verification_status
ORDER BY row.article_date;

LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row
WITH row.article_date AS Event_Date,
     row.original_news_text AS News,
     collect(row) AS Records
RETURN Event_Date,
       size(Records) AS Company_Records,
       [r IN Records | r.company_name] AS Companies,
       News
ORDER BY Event_Date;

MATCH (d:Disruption)
RETURN count(d) AS Existing_Disruption_Nodes;

LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row

WITH row.article_date AS event_date,
     row.original_news_text AS news,
     collect(row) AS records

MERGE (d:Disruption {
    id: 'DISR_' + replace(event_date, '-', '_')
})

SET d.article_date = event_date,
    d.original_news_text = news,
    d.company_names = [r IN records | r.company_name],
    d.company_record_count = size(records),
    d.news_source = records[0].news_source

RETURN d.id AS Disruption_ID,
       d.article_date AS Event_Date,
       d.company_record_count AS Company_Records;

MATCH (d:Disruption)
RETURN count(d) AS Total_Disruption_Nodes;

LOAD CSV WITH HEADERS
FROM 'file:///extracted_news.csv' AS row

WITH row
WHERE row.company_id IS NOT NULL

MATCH (c:Company {id: row.company_id})

MATCH (d:Disruption {
    id: 'DISR_' + replace(row.article_date, '-', '_')
})

RETURN c.name AS Company,
       d.id AS Disruption_Event,
       row.disruption_type AS Disruption_Type,
       row.impact AS Impact,
       row.extraction_confidence AS Confidence,
       row.verification_status AS Status

ORDER BY d.id, c.name;