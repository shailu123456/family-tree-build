package com.familytree.exception;

/** Thrown when input data is empty, too long or has an invalid format. */
public class InvalidRequestException extends RuntimeException {
    public InvalidRequestException(String message) {
        super(message);
    }
}
