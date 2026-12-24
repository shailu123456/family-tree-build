package com.familytree.dsa;

import com.familytree.model.FamilyMember;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Queue;

/**
 * General Tree written from scratch with the standard Java collections only.
 *
 * <p>Every family member is one node. A node can have any number of children.
 * The class contains the complete DSA engine used by the service layer:</p>
 * <ul>
 *   <li>build a general tree from database rows</li>
 *   <li>recursive preorder traversal (DFS)</li>
 *   <li>level-order traversal (BFS with a Queue)</li>
 *   <li>search by name or ID</li>
 *   <li>children and descendants</li>
 *   <li>generation levels</li>
 * </ul>
 */
public class FamilyTree {

    /**
     * One node of the general tree.
     */
    public static class Node {
        private final String memberId;
        private final String name;
        private final String parentId;
        private final int generation;
        private final List<Node> children = new ArrayList<>();

        private Node(String memberId, String name, String parentId, int generation) {
            this.memberId = memberId;
            this.name = name;
            this.parentId = parentId;
            this.generation = generation;
        }

        public String getMemberId() {
            return memberId;
        }

        public String getName() {
            return name;
        }

        public String getParentId() {
            return parentId;
        }

        /** Root is generation 0, its children are generation 1, and so on. */
        public int getGeneration() {
            return generation;
        }

        public List<Node> getChildren() {
            return children;
        }
    }

    private Node root;
    private final Map<String, Node> index = new LinkedHashMap<>();
    private int maxGeneration = 0;

    /**
     * Builds the general tree from a list of database members.
     *
     * <p>The input does not need to be in parent-before-child order.
     * Members are attached in repeated passes until every member has a parent.
     * Data with zero roots, many roots, a missing parent or a cycle is rejected.</p>
     */
    public void build(Collection<FamilyMember> members) {
        clear();

        if (members == null || members.isEmpty()) {
            return;
        }

        // 1. Copy members into a map so duplicate IDs are detected.
        Map<String, FamilyMember> byId = new LinkedHashMap<>();
        for (FamilyMember member : members) {
            if (member == null || member.getMemberId() == null || member.getMemberId().isBlank()) {
                throw new IllegalStateException("Invalid family data: a member has no ID.");
            }
            String id = member.getMemberId().trim();
            if (byId.put(id, member) != null) {
                throw new IllegalStateException("Invalid family data: duplicate member ID " + id + ".");
            }
        }

        // 2. Sort members by ID so sibling order is stable for every traversal.
        List<FamilyMember> orderedMembers = new ArrayList<>(byId.values());
        orderedMembers.sort(Comparator.comparing(member -> member.getMemberId().trim()));

        // 3. A valid tree has exactly one root (parent_id is NULL).
        List<FamilyMember> roots = new ArrayList<>();
        for (FamilyMember member : orderedMembers) {
            if (member.getParentId() == null || member.getParentId().isBlank()) {
                roots.add(member);
            }
        }
        if (roots.size() != 1) {
            throw new IllegalStateException(
                    "Invalid family data: expected exactly one root member, but found " + roots.size() + ".");
        }

        FamilyMember rootMember = roots.get(0);
        root = new Node(rootMember.getMemberId().trim(), rootMember.getName(), null, 0);
        index.put(root.getMemberId(), root);

        // 4. Attach every other member below its parent. Repeat until no more progress.
        List<FamilyMember> pending = new ArrayList<>(orderedMembers);
        pending.remove(rootMember);

        boolean progress = true;
        while (!pending.isEmpty() && progress) {
            progress = false;
            Iterator<FamilyMember> iterator = pending.iterator();
            while (iterator.hasNext()) {
                FamilyMember member = iterator.next();
                String parentId = member.getParentId() == null ? "" : member.getParentId().trim();
                Node parent = index.get(parentId);

                if (parent != null) {
                    Node node = new Node(
                            member.getMemberId().trim(),
                            member.getName(),
                            parentId,
                            parent.getGeneration() + 1);
                    parent.getChildren().add(node);
                    index.put(node.getMemberId(), node);
                    maxGeneration = Math.max(maxGeneration, node.getGeneration());
                    iterator.remove();
                    progress = true;
                }
            }
        }

        // Members left here have a missing parent or form a cycle.
        if (!pending.isEmpty()) {
            throw new IllegalStateException(
                    "Invalid family data: some members have a missing parent or form a cycle.");
        }
    }

    /** Removes all nodes from the tree. */
    public void clear() {
        root = null;
        index.clear();
        maxGeneration = 0;
    }

    /** Adds the first node. This is allowed only when the tree is empty. */
    public void addRoot(String memberId, String name) {
        if (!isEmpty()) {
            throw new IllegalStateException("A root member already exists.");
        }
        root = new Node(memberId, name, null, 0);
        index.put(memberId, root);
        maxGeneration = 0;
    }

    /**
     * Adds a child below an existing parent.
     *
     * @return true when the child was added, false for a duplicate ID or missing parent
     */
    public boolean addChild(String parentId, String memberId, String name) {
        if (parentId == null || memberId == null || name == null) {
            return false;
        }
        Node parent = index.get(parentId);
        if (parent == null || index.containsKey(memberId)) {
            return false;
        }

        int generation = parent.getGeneration() + 1;
        Node child = new Node(memberId, name, parentId, generation);
        parent.getChildren().add(child);
        index.put(memberId, child);
        maxGeneration = Math.max(maxGeneration, generation);
        return true;
    }

    public boolean isEmpty() {
        return root == null;
    }

    public Node getRoot() {
        return root;
    }

    public int size() {
        return index.size();
    }

    public Node findNode(String memberId) {
        if (memberId == null) {
            return null;
        }
        return index.get(memberId);
    }

    /** Total number of generations. An empty tree has 0 generations. */
    public int getTotalGenerations() {
        return root == null ? 0 : maxGeneration + 1;
    }

    /** Each non-root member adds exactly one parent-child relationship. */
    public int getTotalRelationships() {
        return root == null ? 0 : index.size() - 1;
    }

    /**
     * Recursive Depth-First Search in preorder: node, then each child subtree.
     */
    public List<Node> preorder() {
        List<Node> visitOrder = new ArrayList<>();
        preorder(root, visitOrder);
        return visitOrder;
    }

    private void preorder(Node node, List<Node> visitOrder) {
        if (node == null) {
            return;
        }
        visitOrder.add(node);                       // Visit the current node first.
        for (Node child : node.getChildren()) {
            preorder(child, visitOrder);            // Then visit every child subtree.
        }
    }

    /**
     * Breadth-First Search in level order. A Queue visits nodes level by level.
     */
    public List<Node> levelOrder() {
        List<Node> visitOrder = new ArrayList<>();
        if (root == null) {
            return visitOrder;
        }

        Queue<Node> queue = new ArrayDeque<>();
        queue.offer(root);

        while (!queue.isEmpty()) {
            Node current = queue.poll();
            visitOrder.add(current);
            for (Node child : current.getChildren()) {
                queue.offer(child);                 // Children wait at the back of the queue.
            }
        }
        return visitOrder;
    }

    /**
     * Searches by exact member ID (case-insensitive) or by a part of the name
     * (case-insensitive). All duplicate names are returned.
     */
    public List<Node> search(String query) {
        List<Node> matches = new ArrayList<>();
        if (query == null || query.isBlank()) {
            return matches;
        }

        String text = query.trim();
        for (Node node : index.values()) {
            if (node.getMemberId().equalsIgnoreCase(text)) {
                matches.add(node);
                return matches;
            }
        }

        String lowerText = text.toLowerCase(Locale.ROOT);
        for (Node node : preorder()) {
            if (node.getName() != null && node.getName().toLowerCase(Locale.ROOT).contains(lowerText)) {
                matches.add(node);
            }
        }
        return matches;
    }

    /** Returns the immediate children of a node in traversal order. */
    public List<Node> childrenOf(String memberId) {
        Node node = findNode(memberId);
        if (node == null) {
            return List.of();
        }
        return new ArrayList<>(node.getChildren());
    }

    /**
     * Returns every descendant using DFS. The starting member is not included.
     */
    public List<Node> descendantsOf(String memberId) {
        List<Node> result = new ArrayList<>();
        Node node = findNode(memberId);
        if (node == null) {
            return result;
        }
        collectDescendants(node, result);
        return result;
    }

    private void collectDescendants(Node node, List<Node> result) {
        for (Node child : node.getChildren()) {
            result.add(child);
            collectDescendants(child, result);
        }
    }

    /** Returns the generation level, or -1 when the member does not exist. */
    public int generationOf(String memberId) {
        Node node = findNode(memberId);
        return node == null ? -1 : node.getGeneration();
    }
}
