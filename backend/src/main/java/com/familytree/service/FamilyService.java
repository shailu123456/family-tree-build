package com.familytree.service;

import com.familytree.dsa.FamilyTree;
import com.familytree.dto.FamilyDtos.ChildRequest;
import com.familytree.dto.FamilyDtos.ChildrenView;
import com.familytree.dto.FamilyDtos.DescendantsView;
import com.familytree.dto.FamilyDtos.GenerationView;
import com.familytree.dto.FamilyDtos.MemberView;
import com.familytree.dto.FamilyDtos.RootRequest;
import com.familytree.dto.FamilyDtos.TreeNodeView;
import com.familytree.dto.FamilyDtos.TreeView;
import com.familytree.exception.DuplicateMemberException;
import com.familytree.exception.InvalidRequestException;
import com.familytree.exception.ResourceNotFoundException;
import com.familytree.model.FamilyMember;
import com.familytree.repository.FamilyRepository;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Business logic for member management, validation and tree operations.
 *
 * <p>MySQL is the source of truth. Before every tree operation the service loads
 * the rows from MySQL, rebuilds the General Tree and runs the DSA algorithm.</p>
 */
@Service
@Transactional(readOnly = true)
public class FamilyService {

    private static final Pattern ID_PATTERN = Pattern.compile("^[A-Z0-9_-]+$");

    private final FamilyRepository repository;

    public FamilyService(FamilyRepository repository) {
        this.repository = repository;
    }

    // ---------- Commands ----------

    /** Creates the first and only root member. */
    @Transactional
    public TreeNodeView addRoot(RootRequest request) {
        if (request == null) {
            throw new InvalidRequestException("Request body is required.");
        }
        String memberId = normalizeId(request.memberId(), "Member ID");
        String name = normalizeName(request.name());

        FamilyTree tree = loadTree();
        if (!tree.isEmpty() || repository.count() > 0) {
            throw new DuplicateMemberException(
                    "A root member already exists. Only one root member is allowed per family tree.");
        }
        if (repository.existsById(memberId)) {
            throw new DuplicateMemberException(
                    "Member ID '" + memberId + "' already exists. Use a different ID.");
        }

        repository.saveAndFlush(new FamilyMember(memberId, name, null));
        return TreeNodeView.from(requireNode(loadTree(), memberId));
    }

    /** Adds a new member under an existing parent. */
    @Transactional
    public TreeNodeView addChild(ChildRequest request) {
        if (request == null) {
            throw new InvalidRequestException("Request body is required.");
        }
        String memberId = normalizeId(request.memberId(), "Member ID");
        String name = normalizeName(request.name());
        String parentId = normalizeId(request.parentId(), "Parent ID");

        FamilyTree tree = loadTree();
        if (tree.isEmpty()) {
            throw new ResourceNotFoundException(
                    "No root member exists yet. Add a root member before adding a child.");
        }
        if (repository.existsById(memberId)) {
            throw new DuplicateMemberException(
                    "Member ID '" + memberId + "' already exists. Use a different ID.");
        }

        FamilyMember parent = repository.findById(parentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Parent member with ID '" + parentId + "' was not found. Select an existing parent."));

        repository.saveAndFlush(new FamilyMember(memberId, name, parent));
        return TreeNodeView.from(requireNode(loadTree(), memberId));
    }

    // ---------- Queries ----------

    /** All members in preorder (parent before children) with generation levels. */
    public List<MemberView> getAllMembers() {
        return loadTree().preorder().stream().map(MemberView::from).toList();
    }

    /** Finds members by exact ID or by a part of the name. Duplicate names are all returned. */
    public List<MemberView> searchMembers(String query) {
        String text = query == null ? "" : query.trim();
        if (text.isEmpty()) {
            throw new InvalidRequestException("Please enter a name or member ID to search.");
        }
        if (text.length() > 100) {
            throw new InvalidRequestException("Search text can have at most 100 characters.");
        }
        return loadTree().search(text).stream().map(MemberView::from).toList();
    }

    public MemberView getMember(String memberId) {
        String id = normalizeId(memberId, "Member ID");
        return MemberView.from(requireNode(loadTree(), id));
    }

    /** Complete nested tree with dashboard counts. */
    public TreeView getTree() {
        FamilyTree tree = loadTree();
        if (tree.isEmpty()) {
            return new TreeView(true, null, 0, 0, 0);
        }
        return new TreeView(
                false,
                TreeNodeView.from(tree.getRoot()),
                tree.size(),
                tree.getTotalGenerations(),
                tree.getTotalRelationships());
    }

    /** Recursive preorder DFS order. */
    public List<MemberView> preorderTraversal() {
        return loadTree().preorder().stream().map(MemberView::from).toList();
    }

    /** BFS level-order traversal. */
    public List<MemberView> levelOrderTraversal() {
        return loadTree().levelOrder().stream().map(MemberView::from).toList();
    }

    /** Immediate children of one member. */
    public ChildrenView getChildren(String memberId) {
        String id = normalizeId(memberId, "Member ID");
        FamilyTree.Node node = requireNode(loadTree(), id);
        List<MemberView> children = node.getChildren().stream().map(MemberView::from).toList();
        return new ChildrenView(node.getMemberId(), node.getName(), node.getGeneration(), children.size(), children);
    }

    /** All descendants of one member, found with DFS. */
    public DescendantsView getDescendants(String memberId) {
        String id = normalizeId(memberId, "Member ID");
        FamilyTree tree = loadTree();
        FamilyTree.Node node = requireNode(tree, id);
        List<MemberView> descendants = tree.descendantsOf(id).stream().map(MemberView::from).toList();
        return new DescendantsView(
                node.getMemberId(), node.getName(), node.getGeneration(), descendants.size(), descendants);
    }

    /** Generation level where root is 0. */
    public GenerationView getGeneration(String memberId) {
        String id = normalizeId(memberId, "Member ID");
        FamilyTree tree = loadTree();
        FamilyTree.Node node = requireNode(tree, id);
        return new GenerationView(node.getMemberId(), node.getName(), tree.generationOf(id));
    }

    // ---------- Helpers ----------

    /** Loads all rows from MySQL and builds the General Tree from scratch. */
    private FamilyTree loadTree() {
        FamilyTree tree = new FamilyTree();
        tree.build(repository.findAllByOrderByMemberIdAsc());
        return tree;
    }

    private FamilyTree.Node requireNode(FamilyTree tree, String memberId) {
        FamilyTree.Node node = tree.findNode(memberId);
        if (node == null) {
            throw new ResourceNotFoundException("Member with ID '" + memberId + "' was not found.");
        }
        return node;
    }

    private String normalizeId(String raw, String label) {
        if (raw == null || raw.trim().isEmpty()) {
            throw new InvalidRequestException(label + " is required.");
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        if (value.length() > 50) {
            throw new InvalidRequestException(label + " can have at most 50 characters.");
        }
        if (!ID_PATTERN.matcher(value).matches()) {
            throw new InvalidRequestException(
                    label + " can use only letters, numbers, underscore (_) and hyphen (-).");
        }
        return value;
    }

    private String normalizeName(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            throw new InvalidRequestException("Member name is required.");
        }
        String value = raw.trim();
        if (value.length() > 100) {
            throw new InvalidRequestException("Member name can have at most 100 characters.");
        }
        return value;
    }
}
