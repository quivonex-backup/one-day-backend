
import axios from "axios";
import api from "./api";

import type {
  ApplicationStatus,
} from "./applicationsService";

// ==========================================
// REVIEW TYPES
// ==========================================

export type ReviewType =
  | "EMPLOYEE_TO_EMPLOYER"
  | "EMPLOYER_TO_EMPLOYEE";

export type ReviewRole =
  | "EMPLOYER"
  | "APPLICANT";

export interface Review {
  id: number;
  application: number;
  reviewer: number;
  review_type: ReviewType;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

// ==========================================
// REQUEST PAYLOADS
// ==========================================

export interface CreateReviewPayload {
  application: number;
  rating: number;
  comment: string;
}

export interface ReviewValidationContext {
  applicationStatus: ApplicationStatus;
  role: ReviewRole;
  existingReviews?: Review[];
  currentUserId?: number;
  isActive?: boolean;
}

export interface ReviewEligibility {
  allowed: boolean;
  reason: string | null;
  minRating: number;
  maxRating: number;
  commentRequired: boolean;
  minCommentLength: number;
}

// ==========================================
// USER RATING SUMMARY
// ==========================================

// Returned by POST /reviews/user-rating/.
// Includes reviews received by the user.

export interface UserRatingSummary {
  user_id: number;
  average_rating: number | null;
  total_reviews: number;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data?: T;
  errors?: Record<string, unknown>;
}

// ==========================================
// VALIDATION CONSTANTS
// ==========================================

export const MIN_REVIEW_RATING = 1;

export const MAX_REVIEW_RATING = 5;

export const MAX_NO_SHOW_RATING = 2;

export const MIN_NO_SHOW_COMMENT_LENGTH = 10;

// ==========================================
// ERROR HANDLING
// ==========================================

function extractValidationErrors(
  errors: Record<string, unknown>,
): string {
  return Object.entries(errors)
    .map(([field, value]) => {
      const message = Array.isArray(value)
        ? value.join(", ")
        : typeof value === "string"
          ? value
          : JSON.stringify(value);

      if (field === "non_field_errors") {
        return message;
      }

      return `${field.replace(/_/g, " ")}: ${message}`;
    })
    .join(" | ");
}

export function getReviewErrorMessage(
  error: unknown,
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (
      data?.errors &&
      typeof data.errors === "object"
    ) {
      const validationMessage =
        extractValidationErrors(data.errors);

      if (validationMessage) {
        return validationMessage;
      }
    }

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (error.response?.status === 401) {
      return "Your session has expired. Please log in again.";
    }

    if (error.response?.status === 403) {
      return "You do not have permission to perform this action.";
    }

    if (error.response?.status === 404) {
      return "The requested review was not found.";
    }

    if (error.response?.status === 409) {
      return "The review could not be saved. Refresh your reviews before trying again.";
    }

    if (!error.response) {
      return "Unable to connect to the server.";
    }
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

// ==========================================
// RESPONSE VALIDATION
// ==========================================

function readResponse<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): T {
  if (
    !response.success ||
    response.data === undefined ||
    response.data === null
  ) {
    const validationMessage = response.errors
      ? extractValidationErrors(response.errors)
      : "";

    throw new Error(
      validationMessage ||
        response.message ||
        fallbackMessage,
    );
  }

  return response.data;
}

function validateId(
  id: number,
  label: string,
): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      `A valid ${label.toLowerCase()} ID is required.`,
    );
  }
}

// ==========================================
// DUPLICATE REVIEW CHECK
// ==========================================

export function hasReviewedApplication(
  reviews: Review[],
  applicationId: number,
  currentUserId: number,
): boolean {
  return reviews.some(
    (review) =>
      review.application === applicationId &&
      review.reviewer === currentUserId,
  );
}

// ==========================================
// REVIEW ELIGIBILITY
// ==========================================

export function getReviewEligibility(
  status: ApplicationStatus,
  role: ReviewRole,
  alreadyReviewed = false,
  isActive = true,
): ReviewEligibility {
  const eligibility: ReviewEligibility = {
    allowed: false,
    reason: null,
    minRating: MIN_REVIEW_RATING,
    maxRating: MAX_REVIEW_RATING,
    commentRequired: false,
    minCommentLength: 0,
  };

  if (!isActive) {
    return {
      ...eligibility,
      reason: "This application is no longer active.",
    };
  }

  if (alreadyReviewed) {
    return {
      ...eligibility,
      reason: "You have already reviewed this application.",
    };
  }

  // Both participants can review completed work.

  if (status === "COMPLETED") {
    return {
      ...eligibility,
      allowed: true,
    };
  }

  // Only the employer can review a no-show application.

  if (status === "NO_SHOW") {
    if (role !== "EMPLOYER") {
      return {
        ...eligibility,
        reason:
          "Only the employer can review a no-show application.",
      };
    }

    return {
      ...eligibility,
      allowed: true,
      maxRating: MAX_NO_SHOW_RATING,
      commentRequired: true,
      minCommentLength:
        MIN_NO_SHOW_COMMENT_LENGTH,
    };
  }

  return {
    ...eligibility,
    reason:
      "Only completed or eligible no-show applications can be reviewed.",
  };
}

// ==========================================
// REVIEW PAYLOAD VALIDATION
// ==========================================

export function validateReviewPayload(
  payload: CreateReviewPayload,
  context?: ReviewValidationContext,
): string | null {
  if (
    !Number.isInteger(payload.application) ||
    payload.application <= 0
  ) {
    return "Select a valid application.";
  }

  if (
    !Number.isInteger(payload.rating) ||
    payload.rating < MIN_REVIEW_RATING ||
    payload.rating > MAX_REVIEW_RATING
  ) {
    return "Rating must be between 1 and 5.";
  }

  if (typeof payload.comment !== "string") {
    return "Enter a valid review comment.";
  }

  if (!context) {
    return null;
  }

  const alreadyReviewed =
    context.existingReviews !== undefined &&
    context.currentUserId !== undefined
      ? hasReviewedApplication(
          context.existingReviews,
          payload.application,
          context.currentUserId,
        )
      : false;

  const eligibility = getReviewEligibility(
    context.applicationStatus,
    context.role,
    alreadyReviewed,
    context.isActive ?? true,
  );

  if (!eligibility.allowed) {
    return (
      eligibility.reason ||
      "You cannot review this application."
    );
  }

  if (
    payload.rating > eligibility.maxRating
  ) {
    return "A no-show review supports ratings of 1 or 2 stars only.";
  }

  if (
    eligibility.commentRequired &&
    payload.comment.trim().length <
      eligibility.minCommentLength
  ) {
    return `A no-show review requires a comment of at least ${eligibility.minCommentLength} characters.`;
  }

  return null;
}

// ==========================================
// REVIEW DISPLAY HELPERS
// ==========================================

export function getReviewTypeLabel(
  reviewType: ReviewType,
): string {
  switch (reviewType) {
    case "EMPLOYEE_TO_EMPLOYER":
      return "Applicant to Employer";

    case "EMPLOYER_TO_EMPLOYEE":
      return "Employer to Applicant";

    default:
      return "Review";
  }
}

export function getGivenReviews(
  reviews: Review[],
  currentUserId: number,
): Review[] {
  return reviews.filter(
    (review) =>
      review.reviewer === currentUserId,
  );
}

export function getReceivedReviews(
  reviews: Review[],
  currentUserId: number,
): Review[] {
  // The backend returns reviews belonging to
  // applications in which the logged-in user participates.

  return reviews.filter(
    (review) =>
      review.reviewer !== currentUserId,
  );
}

export function getApplicationReviews(
  reviews: Review[],
  applicationId: number,
): Review[] {
  return reviews.filter(
    (review) =>
      review.application === applicationId,
  );
}

export function formatReviewRating(
  rating: number | null | undefined,
): string {
  if (
    rating === null ||
    rating === undefined ||
    !Number.isFinite(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return "Not rated";
  }

  return `${rating.toFixed(1)} / 5`;
}

// ==========================================
// REVIEW API SERVICE
// ==========================================

// api.ts automatically attaches the JWT access token.

export const reviewsService = {
  // ========================================
  // GET MY REVIEWS
  // POST /reviews/my/
  // ========================================

  async getReviews(): Promise<Review[]> {
    const response = await api.post<
      ApiResponse<Review[]>
    >(
      "/reviews/my/",
      {},
    );

    const reviews = readResponse(
      response.data,
      "Unable to load reviews.",
    );

    if (!Array.isArray(reviews)) {
      throw new Error(
        "Invalid reviews response.",
      );
    }

    return reviews;
  },

  // ========================================
  // GET REVIEW DETAILS
  // POST /reviews/detail/
  // ========================================

  async getReviewDetails(
    reviewId: number,
  ): Promise<Review> {
    validateId(reviewId, "Review");

    const response = await api.post<
      ApiResponse<Review>
    >(
      "/reviews/detail/",
      {
        review_id: reviewId,
      },
    );

    return readResponse(
      response.data,
      "Unable to load review details.",
    );
  },

  // ========================================
  // GET USER RATING
  // POST /reviews/user-rating/
  // ========================================

  async getUserRating(
    userId: number,
  ): Promise<UserRatingSummary> {
    validateId(userId, "User");

    const response = await api.post<
      ApiResponse<UserRatingSummary>
    >(
      "/reviews/user-rating/",
      {
        user_id: userId,
      },
    );

    return readResponse(
      response.data,
      "Unable to load user rating.",
    );
  },

  // ========================================
  // CREATE REVIEW
  // POST /reviews/create/
  // ========================================

  // Existing calls with only the payload remain valid.
  // Pass context to enable application-specific validation.

  async createReview(
    payload: CreateReviewPayload,
    context?: ReviewValidationContext,
  ): Promise<Review> {
    const validationError =
      validateReviewPayload(
        payload,
        context,
      );

    if (validationError) {
      throw new Error(validationError);
    }

    const requestBody: CreateReviewPayload = {
      application: payload.application,
      rating: payload.rating,
      comment: payload.comment.trim(),
    };

    try {
      const response = await api.post<
        ApiResponse<Review>
      >(
        "/reviews/create/",
        requestBody,
      );

      return readResponse(
        response.data,
        "Unable to submit review.",
      );
    } catch (error: unknown) {
      throw new Error(
        getReviewErrorMessage(error),
      );
    }
  },

  // ========================================
  // CREATE NO-SHOW REVIEW
  // POST /reviews/create/
  // ========================================

  async createNoShowReview(
    payload: CreateReviewPayload,
    context?: {
      existingReviews?: Review[];
      currentUserId?: number;
      isActive?: boolean;
    },
  ): Promise<Review> {
    return reviewsService.createReview(
      payload,
      {
        ...context,
        applicationStatus: "NO_SHOW",
        role: "EMPLOYER",
      },
    );
  },
};

export default reviewsService;
