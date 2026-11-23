# AtmoGraph – Neo4j Graph Structure

## Overview
AtmoGraph uses Neo4j to represent companies and their supply-chain connections.

## Node Types

### 1. Company
Stores company information such as company ID, name, sector and risk status.

### 2. Disruption
Stores disruption information such as event date, news details and affected companies.

## Relationship Types

### 1. SUPPLIES_TO
Connects one company to another to represent a supply-chain relationship.

### 2. HAS_DISRUPTION
Connects a company to a disruption event associated with it.

## Graph Statistics
- Company nodes: 382
- Supply-chain relationships: 556
- Disruption nodes: 8
- Disruption relationships: 14

## Risk Status
Companies associated with disruption records marked `needs_review` are assigned the risk status `under_review`.

## Project Workflow
NLP Pipeline → Neo4j Graph Database → Risk Data Export → Interactive Frontend

## Purpose
This graph helps users explore company relationships and understand potential supply-chain disruptions.

**Note:** Disruption records are sample data and are not independently verified real-world events.
