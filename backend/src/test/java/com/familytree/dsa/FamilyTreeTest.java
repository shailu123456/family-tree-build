package com.familytree.dsa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.familytree.model.FamilyMember;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * Unit tests for the hand-written General Tree and its algorithms.
 */
class FamilyTreeTest {

    private FamilyTree tree;

    @BeforeEach
    void setUp() {
        tree = new FamilyTree();
    }

    private FamilyMember member(String id, String name, FamilyMember parent) {
        return new FamilyMember(id, name, parent);
    }

    /** Builds the sample family tree from the project statement. */
    private void buildSampleFamily() {
        FamilyMember grandfather = member("GF001", "Grandfather", null);
        FamilyMember father = member("F001", "Father", grandfather);
        FamilyMember uncle = member("U001", "Uncle", grandfather);
        FamilyMember son = member("S001", "Son", father);
        FamilyMember daughter = member("D001", "Daughter", father);
        FamilyMember cousin = member("C001", "Cousin", uncle);

        // Deliberately shuffled: the build method must not depend on row order.
        tree.build(List.of(cousin, son, uncle, grandfather, daughter, father));
    }

    private List<String> ids(List<FamilyTree.Node> nodes) {
        List<String> result = new ArrayList<>();
        for (FamilyTree.Node node : nodes) {
            result.add(node.getMemberId());
        }
        return result;
    }

    @Test
    @DisplayName("Empty tree returns safe empty results")
    void emptyTree() {
        assertTrue(tree.isEmpty());
        assertNull(tree.getRoot());
        assertEquals(0, tree.size());
        assertEquals(0, tree.getTotalGenerations());
        assertEquals(0, tree.getTotalRelationships());
        assertTrue(tree.preorder().isEmpty());
        assertTrue(tree.levelOrder().isEmpty());
        assertTrue(tree.search("Son").isEmpty());
        assertEquals(-1, tree.generationOf("GF001"));
        assertEquals(List.of(), tree.childrenOf("GF001"));
        assertEquals(List.of(), tree.descendantsOf("GF001"));
    }

    @Test
    @DisplayName("addRoot creates generation 0 and a second root is rejected")
    void addRootAndRejectSecondRoot() {
        tree.addRoot("GF001", "Grandfather");
        assertEquals("GF001", tree.getRoot().getMemberId());
        assertEquals(0, tree.generationOf("GF001"));
        assertThrows(IllegalStateException.class, () -> tree.addRoot("GF002", "Another Root"));
        assertEquals(1, tree.size());
    }

    @Test
    @DisplayName("addChild supports many children and rejects bad input")
    void addChildren() {
        tree.addRoot("GF001", "Grandfather");
        assertTrue(tree.addChild("GF001", "F001", "Father"));
        assertTrue(tree.addChild("GF001", "U001", "Uncle"));
        assertTrue(tree.addChild("F001", "S001", "Son"));
        assertTrue(tree.addChild("F001", "D001", "Daughter"));

        assertEquals(5, tree.size());
        assertEquals(List.of("F001", "U001"), ids(tree.childrenOf("GF001")));
        assertEquals(List.of("S001", "D001"), ids(tree.childrenOf("F001")));
        assertEquals(3, tree.getTotalGenerations());
        assertEquals(4, tree.getTotalRelationships());

        assertFalse(tree.addChild("UNKNOWN", "X001", "Ghost"));
        assertFalse(tree.addChild("GF001", "F001", "Duplicate"));
        assertEquals(5, tree.size());
    }

    @Test
    @DisplayName("build rejects zero roots, many roots, missing parents and cycles")
    void invalidDataIsRejected() {
        tree.build(List.of());
        assertTrue(tree.isEmpty());

        FamilyMember orphan = member("A001", "Orphan", null);
        FamilyMember alsoRoot = member("A002", "Second Root", null);
        assertThrows(IllegalStateException.class, () -> tree.build(List.of(orphan, alsoRoot)));

        FamilyMember ghostParent = member("GHOST", "Ghost", null);
        FamilyMember child = member("C001", "Child", ghostParent);
        assertThrows(IllegalStateException.class, () -> tree.build(List.of(child)));

        FamilyMember root = member("R001", "Root", null);
        FamilyMember parent = member("P001", "Parent", root);
        FamilyMember lostChild = member("L001", "Lost", parent);
        assertThrows(IllegalStateException.class, () -> tree.build(List.of(root, lostChild)));

        FamilyMember cycleRoot = member("R001", "Root", null);
        FamilyMember a = member("A001", "A", null);
        FamilyMember b = member("B001", "B", a);
        FamilyMember aWithParent = member("A001", "A", b); // A -> B -> A is a cycle.
        assertThrows(IllegalStateException.class, () -> tree.build(List.of(aWithParent, b, cycleRoot)));
    }

    @Test
    @DisplayName("Preorder DFS visits node before its children")
    void preorderTraversal() {
        buildSampleFamily();
        assertEquals(
                List.of("GF001", "F001", "S001", "D001", "U001", "C001"),
                ids(tree.preorder()));
    }

    @Test
    @DisplayName("Level-order BFS visits nodes level by level")
    void levelOrderTraversal() {
        buildSampleFamily();
        assertEquals(
                List.of("GF001", "F001", "U001", "S001", "D001", "C001"),
                ids(tree.levelOrder()));
    }

    @Test
    @DisplayName("Generation levels are calculated from the root")
    void generationLevels() {
        buildSampleFamily();
        assertEquals(0, tree.generationOf("GF001"));
        assertEquals(1, tree.generationOf("F001"));
        assertEquals(1, tree.generationOf("U001"));
        assertEquals(2, tree.generationOf("S001"));
        assertEquals(2, tree.generationOf("D001"));
        assertEquals(2, tree.generationOf("C001"));
        assertEquals(3, tree.getTotalGenerations());
        assertEquals(5, tree.getTotalRelationships());
        assertEquals(6, tree.size());
    }

    @Test
    @DisplayName("Children and descendants are identified correctly")
    void childrenAndDescendants() {
        buildSampleFamily();

        assertEquals(List.of("F001", "U001"), ids(tree.childrenOf("GF001")));
        assertEquals(List.of("S001", "D001"), ids(tree.childrenOf("F001")));
        assertEquals(List.of("C001"), ids(tree.childrenOf("U001")));
        assertEquals(List.of(), tree.childrenOf("S001"));

        assertEquals(List.of("F001", "S001", "D001", "U001", "C001"), ids(tree.descendantsOf("GF001")));
        assertEquals(List.of("S001", "D001"), ids(tree.descendantsOf("F001")));
        assertEquals(List.of("C001"), ids(tree.descendantsOf("U001")));
        assertEquals(List.of(), tree.descendantsOf("S001"));
    }

    @Test
    @DisplayName("Search finds duplicate names and exact IDs")
    void searchMembers() {
        buildSampleFamily();
        assertTrue(tree.search("Nobody").isEmpty());

        tree.addChild("F001", "S002", "Son");
        List<FamilyTree.Node> sons = tree.search("son");
        assertEquals(List.of("S001", "S002"), ids(sons));

        List<FamilyTree.Node> byId = tree.search("s002");
        assertEquals(1, byId.size());
        assertEquals("S002", byId.get(0).getMemberId());

        assertEquals(1, tree.search("GF001").size());
        assertEquals(1, tree.search("gF001").size());
    }
}
