package com.familytree.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * Database entity for one family member.
 *
 * <p>The parent is stored as a foreign key to the same table.
 * A root member has a NULL parent_id.</p>
 */
@Entity
@Table(name = "family_members")
public class FamilyMember {

    @Id
    @Column(name = "member_id", length = 50, nullable = false)
    private String memberId;

    @Column(name = "name", length = 100, nullable = false)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "parent_id",
            referencedColumnName = "member_id",
            foreignKey = @ForeignKey(name = "fk_family_members_parent")
    )
    private FamilyMember parent;

    /** Required by JPA. */
    protected FamilyMember() {
    }

    public FamilyMember(String memberId, String name, FamilyMember parent) {
        this.memberId = memberId;
        this.name = name;
        this.parent = parent;
    }

    public String getMemberId() {
        return memberId;
    }

    public String getName() {
        return name;
    }

    public FamilyMember getParent() {
        return parent;
    }

    /** Returns the parent ID, or null when this member is the root. */
    public String getParentId() {
        return parent == null ? null : parent.getMemberId();
    }
}
