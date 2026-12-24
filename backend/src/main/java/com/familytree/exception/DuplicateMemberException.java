package com.familytree.exception;

/** Thrown for a duplicate member ID or a second root member. */
public class DuplicateMemberException extends RuntimeException {
    public DuplicateMemberException(String message) {
        super(message);
    }
}
