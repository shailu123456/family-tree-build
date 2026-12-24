package com.familytree.repository;

import com.familytree.model.FamilyMember;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for the family_members table.
 */
@Repository
public interface FamilyRepository extends JpaRepository<FamilyMember, String> {

    /** Returns all members in a stable order so traversals are repeatable. */
    List<FamilyMember> findAllByOrderByMemberIdAsc();
}
