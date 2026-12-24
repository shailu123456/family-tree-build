# 🌳 Smart Family Relationship Explorer

> **A full-stack web app that turns family relationships into a living General Tree** — built for a **B.Tech DSA Hackathon** using Java Spring Boot, MySQL and a modern HTML/CSS/JS frontend.

<p align="center">
  <img alt="Java" src="https://img.shields.io/badge/Java-17-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white"/>
  <img alt="Spring Boot" src="https://img.shields.io/badge/Spring%20Boot-3.3.5-6DB33F?style=for-the-badge&logo=springboot&logoColor=white"/>
  <img alt="MySQL" src="https://img.shields.io/badge/MySQL-8.4-4479A1?style=for-the-badge&logo=mysql&logoColor=white"/>
  <img alt="Maven" src="https://img.shields.io/badge/Maven-3.9-C71A36?style=for-the-badge&logo=apachemaven&logoColor=white"/>
  <img alt="DSA" src="https://img.shields.io/badge/DSA-General%20Tree%20%7C%20DFS%20%7C%20BFS-ed3aab?style=for-the-badge"/>
</p>

<p align="center">
  <strong>General Tree · Recursive Preorder DFS · Queue-based Level-order BFS · Zero external tree libraries</strong>
</p>

---

## ✨ Highlights

- 🌿 **General Tree** data structure — a parent can have any number of children (no left/right limit).
- 🔍 **Recursive Preorder DFS** and **Queue-based Level-order BFS** animated step-by-step on real backend data.
- 🧩 **10 functional modules**: Dashboard, Add Root, Add Member, Family Tree, Search, Preorder, Level-order, Children & Descendants, Generation Tracker, About.
- 🎨 **Attractive magenta/pink UI** with animated nodes, zoom/pan controls, toasts and loading states.
- 🖼️ **Age & gender avatars** (old / young / child × male / female) rendered on every tree node.
- 💾 **MySQL persistence** with a clean self-referencing `family_members` table.
- 🧪 **22 passing tests** (9 DSA unit + 13 REST integration) using H2 in-memory for tests.

---

## 🏗️ Architecture

```
┌──────────────┐     REST/JSON     ┌────────────────────┐     JPA     ┌────────────┐
│  Browser UI  │  ──────────────▶  │  Spring Boot 3.3   │  ────────▶  │  MySQL 8   │
│ HTML/CSS/JS  │  ◀──────────────  │  FamilyController  │  ◀────────  │ family_tree│
└──────────────┘                   │  FamilyService     │             └────────────┘
                                    │  FamilyTree (DSA)  │
                                    │  FamilyRepository  │
                                    └────────────────────┘
```

**Request flow:** User click → Frontend → REST API → Controller → Service → Java DSA Engine → Repository → MySQL.

---

## 📁 Project Structure

```
Family-Relationship-Explorer/
├── backend/                 # Spring Boot 3.3.5 (Java 17) + Maven
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/familytree/
│       │   ├── FamilyTreeApp.java          # entry point
│       │   ├── config/WebConfig.java       # CORS
│       │   ├── controller/FamilyController.java
│       │   ├── dsa/FamilyTree.java         # 🌟 General Tree + DFS + BFS
│       │   ├── dto/FamilyDtos.java
│       │   ├── exception/                  # friendly error handling
│       │   ├── model/FamilyMember.java     # self-referencing JPA entity
│       │   ├── repository/FamilyRepository.java
│       │   └── service/FamilyService.java
│       └── test/                           # 22 tests
├── frontend/                # Static SPA (no build step)
│   ├── index.html
│   ├── css/style.css       # magenta/pink theme
│   ├── js/                 # config, api, tree, traversal, app
│   └── assets/avatars/     # age/gender avatars
├── database/
│   ├── schema.sql
│   └── sample_data.sql
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- **Java 17** (Temurin recommended)
- **Maven 3.9+**
- **MySQL 8+**

### 1. Database
```sql
CREATE DATABASE family_tree_db;
```
Then run:
```bash
mysql -u root -p family_tree_db < database/schema.sql
# optional sample data
mysql -u root -p family_tree_db < database/sample_data.sql
```

### 2. Backend
```bash
cd backend
mvn spring-boot:run
# or
mvn clean package
java -jar target/family-tree-backend-1.0.0.jar
```
Backend runs on **http://localhost:8080**.

### 3. Frontend
Serve the `frontend/` folder with any static server:
```bash
cd frontend
python -m http.server 5500
# or use VS Code Live Server
```
Open **http://localhost:5500**.

> 💡 The frontend talks to `http://localhost:8080/api` by default. Override with `?api=http://host:port/api`.

---

## 🔌 REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/members/root` | Create the single root member |
| `POST` | `/api/members/child` | Add a child under a parent |
| `GET`  | `/api/members` | List all members |
| `GET`  | `/api/members/search?name=` | Search by name or ID |
| `GET`  | `/api/members/{id}` | Get one member |
| `GET`  | `/api/tree` | Full nested tree |
| `GET`  | `/api/tree/preorder` | Preorder DFS order |
| `GET`  | `/api/tree/levelorder` | Level-order BFS order |
| `GET`  | `/api/members/{id}/children` | Immediate children |
| `GET`  | `/api/members/{id}/descendants` | All descendants (DFS) |
| `GET`  | `/api/members/{id}/generation` | Generation level |

---

## 🧮 DSA Details

### General Tree
Each node stores `memberId`, `name`, `parentId`, `generation` and a `List<Node> children`. No external tree library is used.

### Recursive Preorder DFS
```
preorder(node):
  if node is null: return
  visit(node)
  for child in node.children:
    preorder(child)
```
**Time:** O(n) · **Space:** O(h)

### Queue-based Level-order BFS
```
levelOrder(root):
  queue = new Queue()
  queue.enqueue(root)
  while queue is not empty:
    node = queue.dequeue()
    visit(node)
    for child in node.children:
      queue.enqueue(child)
```
**Time:** O(n) · **Space:** O(w) (max width)

---

## 🗄️ Database Schema

```sql
CREATE DATABASE family_tree_db;
USE family_tree_db;

CREATE TABLE family_members (
  member_id VARCHAR(50)  PRIMARY KEY,
  name      VARCHAR(100) NOT NULL,
  parent_id VARCHAR(50),
  FOREIGN KEY (parent_id) REFERENCES family_members(member_id)
);

-- Exactly one row has parent_id = NULL (the root).
```

**Sample tree:**
```
Grandfather (GF001)  ← root, Gen 0
├── Father (F001)     ← Gen 1
│   ├── Son (S001)    ← Gen 2
│   └── Daughter (D001) ← Gen 2
└── Uncle (U001)     ← Gen 1
    └── Cousin (C001) ← Gen 2
```

- **Preorder:** `GF001 F001 S001 D001 U001 C001`
- **Level-order:** `GF001 F001 U001 S001 D001 C001`

---

## 🎨 UI Features

- 🌈 Magenta/pink theme with purple/blue accents and Space Grotesk font.
- 🎬 Animated tree nodes with staggered entry and traversal highlighting.
- 🔎 Zoom in / zoom out / reset view + drag-to-pan on the family tree.
- 🔔 Success & error toast notifications.
- ⏳ Loading indicators and connection status badge.
- 📱 Responsive layout (sidebar collapses on mobile).
- 🖼️ Age & gender avatars: **old / young / child** × **male / female**.

---

## 🧪 Tests

```bash
cd backend
mvn test
```

Expected:
```
Tests run: 22, Failures: 0, Errors: 0
```
- `FamilyTreeTest` — 9 DSA unit tests (build, pre-order, level-order, search, children, descendants, generation).
- `FamilyControllerIntegrationTest` — 13 REST integration tests (H2 in-memory).

---

## 🌐 Deployment

- **Frontend** → Vercel (static, no build step). Set the API base via `?api=` or `js/config.js`.
- **Backend** → Any Java-compatible host (Render, Railway, AWS, etc.). Run with `JPA_DDL_AUTO=validate`.

---

## 📜 License

Built for a **B.Tech DSA Hackathon**. Free to use for learning and demos.

<p align="center">Made with 💜 for the DSA Hackathon</p>
