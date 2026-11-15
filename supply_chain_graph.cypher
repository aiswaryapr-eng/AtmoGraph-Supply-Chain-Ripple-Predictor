// ATMOGRAPH - SUPPLY CHAIN GRAPH CREATION

// 1. Create a unique constraint for company IDs

CREATE CONSTRAINT company_id_unique IF NOT EXISTS
FOR (c:Company)
REQUIRE c.id IS UNIQUE;


// 2. Import company data from CSV

LOAD CSV WITH HEADERS FROM 'file:///sectivia-companies-clean.csv' AS row
MERGE (c:Company {id: row.id})
SET c.ticker = row.ticker,
    c.name = row.name,
    c.exchange = row.exchange,
    c.country = row.country,
    c.sector = row.sector,
    c.segment = row.segment,
    c.listed = toBoolean(row.listed);


// 3. Import supplier-customer relationships

LOAD CSV WITH HEADERS FROM 'file:///sectivia-relations-clean.csv' AS row
MATCH (s:Company {id: row.supplier_id})
MATCH (c:Company {id: row.customer_id})
MERGE (s)-[r:SUPPLIES_TO]->(c)
SET r.description = row.what,
    r.source = row.source,
    r.url = row.url,
    r.sector = row.sector;


// 4. Verify company count

MATCH (c:Company)
RETURN count(c) AS Total_Companies;


// 5. Verify relationship count

MATCH ()-[r:SUPPLIES_TO]->()
RETURN count(r) AS Total_Relationships;


// 6. Visualize the complete supply chain graph

MATCH (s:Company)-[r:SUPPLIES_TO]->(c:Company)
RETURN s, r, c
LIMIT 100;

// PROJECT WORKFLOW SUMMARY
// 1. Create a unique ID constraint for companies.
// 2. Import company details from the CSV file.
// 3. Create supplier-customer relationships.
// 4. Verify the total number of companies and relationships.
// 5. Display the supply chain network for analysis.


// 7. Analyse companies by sector

MATCH (c:Company)
RETURN c.sector AS Sector, count(c) AS Company_Count
ORDER BY Company_Count DESC;
