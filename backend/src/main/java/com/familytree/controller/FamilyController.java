package com.familytree.controller;

import com.familytree.dto.FamilyDtos.ChildRequest;
import com.familytree.dto.FamilyDtos.ChildrenView;
import com.familytree.dto.FamilyDtos.DescendantsView;
import com.familytree.dto.FamilyDtos.GenerationView;
import com.familytree.dto.FamilyDtos.MemberView;
import com.familytree.dto.FamilyDtos.RootRequest;
import com.familytree.dto.FamilyDtos.TreeNodeView;
import com.familytree.dto.FamilyDtos.TreeView;
import com.familytree.service.FamilyService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST API endpoints for the Smart Family Relationship Explorer.
 */
@RestController
@RequestMapping("/api")
public class FamilyController {

    private final FamilyService familyService;

    public FamilyController(FamilyService familyService) {
        this.familyService = familyService;
    }

    // ---------- Create ----------

    /** Creates the root member. Only one root is allowed. */
    @PostMapping("/members/root")
    @ResponseStatus(HttpStatus.CREATED)
    public TreeNodeView addRoot(@Valid @RequestBody RootRequest request) {
        return familyService.addRoot(request);
    }

    /** Adds a child below an existing parent. */
    @PostMapping("/members/child")
    @ResponseStatus(HttpStatus.CREATED)
    public TreeNodeView addChild(@Valid @RequestBody ChildRequest request) {
        return familyService.addChild(request);
    }

    // ---------- Read: members and search ----------

    @GetMapping("/members")
    public List<MemberView> getAllMembers() {
        return familyService.getAllMembers();
    }

    /**
     * Searches by name part or exact member ID.
     * Example: /api/members/search?name=Son  or  /api/members/search?name=S001
     */
    @GetMapping("/members/search")
    public List<MemberView> searchMembers(@RequestParam("name") String name) {
        return familyService.searchMembers(name);
    }

    @GetMapping("/members/{id}")
    public MemberView getMember(@PathVariable("id") String id) {
        return familyService.getMember(id);
    }

    // ---------- Read: tree and traversals ----------

    @GetMapping("/tree")
    public TreeView getTree() {
        return familyService.getTree();
    }

    @GetMapping("/tree/preorder")
    public List<MemberView> preorderTraversal() {
        return familyService.preorderTraversal();
    }

    @GetMapping("/tree/levelorder")
    public List<MemberView> levelOrderTraversal() {
        return familyService.levelOrderTraversal();
    }

    // ---------- Read: relationships ----------

    @GetMapping("/members/{id}/children")
    public ChildrenView getChildren(@PathVariable("id") String id) {
        return familyService.getChildren(id);
    }

    @GetMapping("/members/{id}/descendants")
    public DescendantsView getDescendants(@PathVariable("id") String id) {
        return familyService.getDescendants(id);
    }

    @GetMapping("/members/{id}/generation")
    public GenerationView getGeneration(@PathVariable("id") String id) {
        return familyService.getGeneration(id);
    }
}
