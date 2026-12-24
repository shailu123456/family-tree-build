package com.familytree.dto;

import com.familytree.dsa.FamilyTree;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request and response shapes used by the REST API.
 */
public final class FamilyDtos {

    private FamilyDtos() {
    }

    // ---------- Requests ----------

    public record RootRequest(
            @NotBlank(message = "Member ID is required.")
            @Size(max = 50, message = "Member ID can have at most 50 characters.")
            @Pattern(regexp = "^[A-Za-z0-9_-]+$",
                    message = "Member ID can use only letters, numbers, underscore (_) and hyphen (-).")
            String memberId,

            @NotBlank(message = "Member name is required.")
            @Size(max = 100, message = "Member name can have at most 100 characters.")
            String name
    ) {
    }

    public record ChildRequest(
            @NotBlank(message = "Member ID is required.")
            @Size(max = 50, message = "Member ID can have at most 50 characters.")
            @Pattern(regexp = "^[A-Za-z0-9_-]+$",
                    message = "Member ID can use only letters, numbers, underscore (_) and hyphen (-).")
            String memberId,

            @NotBlank(message = "Member name is required.")
            @Size(max = 100, message = "Member name can have at most 100 characters.")
            String name,

            @NotBlank(message = "Parent ID is required.")
            @Size(max = 50, message = "Parent ID can have at most 50 characters.")
            @Pattern(regexp = "^[A-Za-z0-9_-]+$",
                    message = "Parent ID can use only letters, numbers, underscore (_) and hyphen (-).")
            String parentId
    ) {
    }

    // ---------- Responses ----------

    /** One flat member row with its calculated generation level. */
    public record MemberView(String memberId, String name, String parentId, int generation) {
        public static MemberView from(FamilyTree.Node node) {
            return new MemberView(
                    node.getMemberId(),
                    node.getName(),
                    node.getParentId(),
                    node.getGeneration());
        }
    }

    /** One node in the nested tree returned by GET /api/tree. */
    public record TreeNodeView(
            String memberId,
            String name,
            String parentId,
            int generation,
            List<TreeNodeView> children
    ) {
        public static TreeNodeView from(FamilyTree.Node node) {
            List<TreeNodeView> childViews = node.getChildren()
                    .stream()
                    .map(TreeNodeView::from)
                    .toList();
            return new TreeNodeView(
                    node.getMemberId(),
                    node.getName(),
                    node.getParentId(),
                    node.getGeneration(),
                    childViews);
        }
    }

    /** Full tree plus dashboard summary values. */
    public record TreeView(
            boolean empty,
            TreeNodeView root,
            int totalMembers,
            int totalGenerations,
            int totalRelationships
    ) {
    }

    public record ChildrenView(
            String memberId,
            String name,
            int generation,
            int count,
            List<MemberView> children
    ) {
    }

    public record DescendantsView(
            String memberId,
            String name,
            int generation,
            int count,
            List<MemberView> descendants
    ) {
    }

    public record GenerationView(String memberId, String name, int generation) {
    }
}
