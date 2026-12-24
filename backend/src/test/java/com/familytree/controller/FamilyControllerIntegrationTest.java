package com.familytree.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.familytree.model.FamilyMember;
import com.familytree.repository.FamilyRepository;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * End-to-end API tests through the real controller, service, DSA engine and JPA repository.
 * The test profile uses an in-memory H2 database. The production profile uses MySQL.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FamilyControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private FamilyRepository repository;

    @BeforeEach
    void cleanDatabase() {
        repository.deleteAll();
    }

    private ResultActions postRoot(String memberId, String name) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("memberId", memberId, "name", name));
        return mockMvc.perform(post("/api/members/root")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private ResultActions postChild(String memberId, String name, String parentId) throws Exception {
        String body = objectMapper.writeValueAsString(
                Map.of("memberId", memberId, "name", name, "parentId", parentId));
        return mockMvc.perform(post("/api/members/child")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private void addRootOk(String memberId, String name) throws Exception {
        postRoot(memberId, name).andExpect(status().isCreated());
    }

    private void addChildOk(String memberId, String name, String parentId) throws Exception {
        postChild(memberId, name, parentId).andExpect(status().isCreated());
    }

    /**          Grandfather
     *          /         \
     *       Father       Uncle
     *       /    \          \
     *     Son   Daughter    Cousin
     */
    private void createSampleFamily() throws Exception {
        addRootOk("GF001", "Grandfather");
        addChildOk("F001", "Father", "GF001");
        addChildOk("U001", "Uncle", "GF001");
        addChildOk("S001", "Son", "F001");
        addChildOk("D001", "Daughter", "F001");
        addChildOk("C001", "Cousin", "U001");
    }

    @Test
    @DisplayName("Empty tree: tree, members and traversals return safe empty data")
    void emptyTree() throws Exception {
        mockMvc.perform(get("/api/tree"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.empty").value(true))
                .andExpect(jsonPath("$.root").doesNotExist())
                .andExpect(jsonPath("$.totalMembers").value(0))
                .andExpect(jsonPath("$.totalGenerations").value(0))
                .andExpect(jsonPath("$.totalRelationships").value(0));

        mockMvc.perform(get("/api/members")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/tree/preorder")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/tree/levelorder")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/members/search").param("name", "Son"))
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/members/GF001/generation"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.message", containsString("GF001")));
    }

    @Test
    @DisplayName("Root creation: saved in the database, IDs are normalized, a second root is rejected")
    void createRootAndRejectSecondRoot() throws Exception {
        postRoot("gf001", "  Grandfather  ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.memberId").value("GF001"))
                .andExpect(jsonPath("$.name").value("Grandfather"))
                .andExpect(jsonPath("$.parentId").doesNotExist())
                .andExpect(jsonPath("$.generation").value(0));

        Optional<FamilyMember> saved = repository.findById("GF001");
        assertTrue(saved.isPresent());
        assertEquals("Grandfather", saved.get().getName());
        assertEquals(null, saved.get().getParentId());
        assertEquals(1, repository.count());

        postRoot("GF002", "Second Root")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message", containsString("Only one root")))
                .andExpect(jsonPath("$.message", containsString("already exists")));
        assertEquals(1, repository.count());

        mockMvc.perform(get("/api/members/GF001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Grandfather"))
                .andExpect(jsonPath("$.generation").value(0));
    }

    @Test
    @DisplayName("Sample family: tree structure, counts, generations and relationships")
    void sampleFamilyTreeAndGenerations() throws Exception {
        createSampleFamily();

        mockMvc.perform(get("/api/tree"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.empty").value(false))
                .andExpect(jsonPath("$.root.memberId").value("GF001"))
                .andExpect(jsonPath("$.root.generation").value(0))
                .andExpect(jsonPath("$.root.children", hasSize(2)))
                .andExpect(jsonPath("$.root.children[0].memberId").value("F001"))
                .andExpect(jsonPath("$.root.children[0].children", hasSize(2)))
                .andExpect(jsonPath("$.root.children[0].children[0].memberId").value("S001"))
                .andExpect(jsonPath("$.root.children[0].children[0].generation").value(2))
                .andExpect(jsonPath("$.root.children[0].children[1].memberId").value("D001"))
                .andExpect(jsonPath("$.root.children[1].memberId").value("U001"))
                .andExpect(jsonPath("$.root.children[1].children[0].memberId").value("C001"))
                .andExpect(jsonPath("$.totalMembers").value(6))
                .andExpect(jsonPath("$.totalGenerations").value(3))
                .andExpect(jsonPath("$.totalRelationships").value(5));

        mockMvc.perform(get("/api/members"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[0].memberId").value("GF001"))
                .andExpect(jsonPath("$[2].memberId").value("S001"))
                .andExpect(jsonPath("$[2].generation").value(2));

        mockMvc.perform(get("/api/members/S001/generation"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memberId").value("S001"))
                .andExpect(jsonPath("$.generation").value(2));
        mockMvc.perform(get("/api/members/gf001/generation"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.generation").value(0));
        mockMvc.perform(get("/api/members/U001/generation"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.generation").value(1));
    }

    @Test
    @DisplayName("Multiple children and multiple generations are stored for each parent")
    void manyChildrenAndDeepGenerations() throws Exception {
        addRootOk("R001", "Root");
        addChildOk("C001", "Child One", "R001");
        addChildOk("C002", "Child Two", "R001");
        addChildOk("C003", "Child Three", "R001");
        addChildOk("G001", "Grandchild One", "C001");
        addChildOk("G002", "Grandchild Two", "C001");
        addChildOk("GG001", "Great Grandchild", "G001");

        mockMvc.perform(get("/api/tree"))
                .andExpect(jsonPath("$.totalMembers").value(7))
                .andExpect(jsonPath("$.totalGenerations").value(4))
                .andExpect(jsonPath("$.totalRelationships").value(6))
                .andExpect(jsonPath("$.root.children", hasSize(3)))
                .andExpect(jsonPath("$.root.children[0].children", hasSize(2)))
                .andExpect(jsonPath("$.root.children[0].children[0].children[0].generation").value(3));

        mockMvc.perform(get("/api/members/GG001/generation"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.generation").value(3));
    }

    @Test
    @DisplayName("Duplicate member ID is rejected and nothing extra is saved")
    void duplicateMemberId() throws Exception {
        addRootOk("GF001", "Grandfather");
        addChildOk("F001", "Father", "GF001");

        postChild("F001", "Another Father", "GF001")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message", containsString("already exists")));

        postChild("f001", "Lowercase Duplicate", "GF001")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("F001")));

        assertEquals(2, repository.count());
    }

    @Test
    @DisplayName("Invalid parent ID, missing parent and adding a child to an empty tree fail cleanly")
    void invalidParent() throws Exception {
        postChild("C001", "Child", "GF001")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", containsString("No root member exists yet")));

        addRootOk("GF001", "Grandfather");
        postChild("C001", "Child", "GHOST")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.message", containsString("GHOST")))
                .andExpect(jsonPath("$.message", containsString("was not found")));

        assertEquals(1, repository.count());
        assertFalse(repository.findById("C001").isPresent());
    }

    @Test
    @DisplayName("Request validation rejects blank, malformed and badly formatted input")
    void validationErrors() throws Exception {
        mockMvc.perform(post("/api/members/root")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("memberId", "", "name", " "))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.memberId").exists())
                .andExpect(jsonPath("$.fieldErrors.name").exists());

        mockMvc.perform(post("/api/members/root")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("memberId", "GF 001", "name", "Grandfather"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.memberId", containsString("letters, numbers")));

        mockMvc.perform(post("/api/members/root")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not valid json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/members/search"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("name")));

        mockMvc.perform(get("/api/members/search").param("name", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Please enter a name")));

        assertEquals(0, repository.count());
    }

    @Test
    @DisplayName("Search handles duplicate names, partial names, IDs and unknown text")
    void searchMembers() throws Exception {
        addRootOk("R001", "Maya");
        addChildOk("A001", "Aarav", "R001");
        addChildOk("A002", "Aarav", "R001");
        addChildOk("A003", "Aarohi", "R001");
        addChildOk("A004", "Meera", "R001");

        mockMvc.perform(get("/api/members/search").param("name", "Aarav"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].memberId").value("A001"))
                .andExpect(jsonPath("$[0].name").value("Aarav"))
                .andExpect(jsonPath("$[0].generation").value(1))
                .andExpect(jsonPath("$[1].memberId").value("A002"))
                .andExpect(jsonPath("$[1].name").value("Aarav"));

        mockMvc.perform(get("/api/members/search").param("name", "aar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)));

        mockMvc.perform(get("/api/members/search").param("name", "a002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].memberId").value("A002"));

        mockMvc.perform(get("/api/members/search").param("name", "Maya"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].memberId").value("R001"));

        mockMvc.perform(get("/api/members/search").param("name", "Nobody"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("Preorder endpoint uses recursive DFS")
    void preorderTraversal() throws Exception {
        createSampleFamily();

        mockMvc.perform(get("/api/tree/preorder"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[0].memberId").value("GF001"))
                .andExpect(jsonPath("$[1].memberId").value("F001"))
                .andExpect(jsonPath("$[2].memberId").value("S001"))
                .andExpect(jsonPath("$[3].memberId").value("D001"))
                .andExpect(jsonPath("$[4].memberId").value("U001"))
                .andExpect(jsonPath("$[5].memberId").value("C001"));
    }

    @Test
    @DisplayName("Level-order endpoint uses BFS with a queue")
    void levelOrderTraversal() throws Exception {
        createSampleFamily();

        mockMvc.perform(get("/api/tree/levelorder"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[0].memberId").value("GF001"))
                .andExpect(jsonPath("$[1].memberId").value("F001"))
                .andExpect(jsonPath("$[2].memberId").value("U001"))
                .andExpect(jsonPath("$[3].memberId").value("S001"))
                .andExpect(jsonPath("$[4].memberId").value("D001"))
                .andExpect(jsonPath("$[5].memberId").value("C001"));
    }

    @Test
    @DisplayName("Children and descendants endpoints return correct lists and counts")
    void childrenAndDescendants() throws Exception {
        createSampleFamily();

        mockMvc.perform(get("/api/members/GF001/children"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memberId").value("GF001"))
                .andExpect(jsonPath("$.generation").value(0))
                .andExpect(jsonPath("$.count").value(2))
                .andExpect(jsonPath("$.children", hasSize(2)))
                .andExpect(jsonPath("$.children[0].memberId").value("F001"))
                .andExpect(jsonPath("$.children[1].memberId").value("U001"));

        mockMvc.perform(get("/api/members/F001/children"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(2))
                .andExpect(jsonPath("$.children[0].memberId").value("S001"))
                .andExpect(jsonPath("$.children[1].memberId").value("D001"));

        mockMvc.perform(get("/api/members/GF001/descendants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memberId").value("GF001"))
                .andExpect(jsonPath("$.count").value(5))
                .andExpect(jsonPath("$.descendants", hasSize(5)))
                .andExpect(jsonPath("$.descendants[0].memberId").value("F001"))
                .andExpect(jsonPath("$.descendants[4].memberId").value("C001"));

        mockMvc.perform(get("/api/members/F001/descendants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(2))
                .andExpect(jsonPath("$.descendants[0].memberId").value("S001"))
                .andExpect(jsonPath("$.descendants[1].memberId").value("D001"));

        mockMvc.perform(get("/api/members/S001/children"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0))
                .andExpect(jsonPath("$.children", hasSize(0)));

        mockMvc.perform(get("/api/members/S001/descendants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0))
                .andExpect(jsonPath("$.descendants", hasSize(0)));

        mockMvc.perform(get("/api/members/UNKNOWN/children"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
        mockMvc.perform(get("/api/members/UNKNOWN/descendants"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/members/UNKNOWN/generation"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/members/UNKNOWN"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Database persistence: parent foreign key is stored and read back")
    void databasePersistence() throws Exception {
        createSampleFamily();

        assertEquals(6, repository.count());
        FamilyMember son = repository.findById("S001").orElseThrow();
        assertEquals("Son", son.getName());
        assertEquals("F001", son.getParentId());
        FamilyMember root = repository.findById("GF001").orElseThrow();
        assertEquals(null, root.getParentId());

        // deleteAll + rebuild must fail through JPA? No: deleting a parent with children is blocked by the foreign key.
        // This proves the parent_id column has a real foreign key constraint.
        boolean blocked = false;
        try {
            repository.deleteById("F001");
            repository.flush();
        } catch (RuntimeException ex) {
            blocked = true;
        }
        assertTrue(blocked, "Deleting a parent with children must be blocked by the foreign key.");
        assertEquals(6, repository.count());
    }

    @Test
    @DisplayName("Unknown endpoints and unsupported methods return JSON errors")
    void routingErrors() throws Exception {
        mockMvc.perform(get("/api/not-a-real-endpoint"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
        mockMvc.perform(put("/api/tree"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
    }
}
