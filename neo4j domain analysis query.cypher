// ATMOGRAPH - SEMICONDUCTOR & ELECTRONICS DOMAIN ANALYSIS

// 1. Count companies in each semiconductor segment

MATCH (c:Company)
WHERE toLower(c.sector) = 'ai'
  AND c.segment IN [
    'Chips & accelerators',
    'Semiconductor equipment & IP',
    'Devices & electronics manufacturing'
  ]
RETURN c.segment AS Segment,
       count(c) AS Total_Companies
ORDER BY Total_Companies DESC;


// 2. Count direct trading partners

MATCH (core:Company)
WHERE toLower(core.sector) = 'ai'
  AND core.segment IN [
    'Chips & accelerators',
    'Semiconductor equipment & IP',
    'Devices & electronics manufacturing'
  ]
MATCH (core)-[:SUPPLIES_TO]-(partner:Company)
WHERE NOT (
    toLower(partner.sector) = 'ai'
    AND partner.segment IN [
      'Chips & accelerators',
      'Semiconductor equipment & IP',
      'Devices & electronics manufacturing'
    ]
)
RETURN count(DISTINCT partner) AS Direct_Trading_Partners;


// 3. Count relationships touching core companies

MATCH (a:Company)-[r:SUPPLIES_TO]->(b:Company)
WHERE
(
    toLower(a.sector) = 'ai'
    AND a.segment IN [
      'Chips & accelerators',
      'Semiconductor equipment & IP',
      'Devices & electronics manufacturing'
    ]
)
OR
(
    toLower(b.sector) = 'ai'
    AND b.segment IN [
      'Chips & accelerators',
      'Semiconductor equipment & IP',
      'Devices & electronics manufacturing'
    ]
)
RETURN count(r) AS Ecosystem_Relationships;


// 4. Count relationships within the complete ecosystem

MATCH (a:Company)-[r:SUPPLIES_TO]->(b:Company)
WHERE
(
    (
        toLower(a.sector) = 'ai'
        AND a.segment IN [
            'Chips & accelerators',
            'Semiconductor equipment & IP',
            'Devices & electronics manufacturing'
        ]
    )
    OR EXISTS {
        MATCH (a)-[:SUPPLIES_TO]-(core:Company)
        WHERE toLower(core.sector) = 'ai'
          AND core.segment IN [
              'Chips & accelerators',
              'Semiconductor equipment & IP',
              'Devices & electronics manufacturing'
          ]
    }
)
AND
(
    (
        toLower(b.sector) = 'ai'
        AND b.segment IN [
            'Chips & accelerators',
            'Semiconductor equipment & IP',
            'Devices & electronics manufacturing'
        ]
    )
    OR EXISTS {
        MATCH (b)-[:SUPPLIES_TO]-(core:Company)
        WHERE toLower(core.sector) = 'ai'
          AND core.segment IN [
              'Chips & accelerators',
              'Semiconductor equipment & IP',
              'Devices & electronics manufacturing'
          ]
    }
)
RETURN count(r) AS Total_Ecosystem_Relationships;


// 5. Count ecosystem companies and isolated companies

MATCH (core:Company)
WHERE toLower(core.sector) = 'ai'
  AND core.segment IN [
    'Chips & accelerators',
    'Semiconductor equipment & IP',
    'Devices & electronics manufacturing'
  ]

WITH collect(core) AS cores

CALL (cores) {
    UNWIND cores AS core
    MATCH (core)-[:SUPPLIES_TO]-(partner:Company)
    RETURN collect(DISTINCT partner) AS partners
}

WITH cores, partners
UNWIND cores + partners AS company
WITH collect(DISTINCT company) AS ecosystem

UNWIND ecosystem AS company
WITH ecosystem, company,
     EXISTS {
         MATCH (company)-[:SUPPLIES_TO]-(other:Company)
         WHERE other IN ecosystem
     } AS hasConnection

RETURN
    size(ecosystem) AS Total_Ecosystem_Companies,
    sum(CASE WHEN hasConnection = false THEN 1 ELSE 0 END) AS Isolated_Companies;


// 6. Visualize the complete ecosystem graph

MATCH (core:Company)
WHERE toLower(core.sector) = 'ai'
  AND core.segment IN [
    'Chips & accelerators',
    'Semiconductor equipment & IP',
    'Devices & electronics manufacturing'
  ]

WITH collect(core) AS cores

CALL (cores) {
    UNWIND cores AS c
    MATCH (c)-[:SUPPLIES_TO]-(partner:Company)
    RETURN collect(DISTINCT partner) AS partners
}

WITH cores + partners AS rawNodes
UNWIND rawNodes AS n
WITH collect(DISTINCT n) AS ecosystem

MATCH (a:Company)-[r:SUPPLIES_TO]->(b:Company)
WHERE a IN ecosystem AND b IN ecosystem

RETURN a, r, b;

// 7. Rank companies by number of ecosystem connections

MATCH (core:Company)
WHERE toLower(core.sector) = 'ai'
  AND core.segment IN [
    'Chips & accelerators',
    'Semiconductor equipment & IP',
    'Devices & electronics manufacturing'
  ]

WITH collect(core) AS cores

CALL (cores) {
    UNWIND cores AS c
    MATCH (c)-[:SUPPLIES_TO]-(partner:Company)
    RETURN collect(DISTINCT partner) AS partners
}

WITH cores + partners AS rawNodes
UNWIND rawNodes AS n
WITH collect(DISTINCT n) AS ecosystem

UNWIND ecosystem AS company
OPTIONAL MATCH (company)-[:SUPPLIES_TO]-(connected:Company)
WHERE connected IN ecosystem

RETURN company.name AS Company,
       company.sector AS Sector,
       count(DISTINCT connected) AS Total_Connections
ORDER BY Total_Connections DESC
LIMIT 10;
// This section analyses companies across semiconductor segments and categories.
