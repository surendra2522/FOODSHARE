package com.foodshareai.app.models;

import com.google.firebase.Timestamp;
import java.util.ArrayList;
import java.util.List;

/**
 * Native Android Firestore DTO for FoodShareAI Surplus Donations
 * Supports Exclusive Best-NGO-First Donation Routing.
 */
public class Donation {
    private String id;
    private String title;
    private String foodType;
    private String quantity;
    private String status;
    private String donorId;
    private String donorName;
    private Double latitude;
    private Double longitude;

    // Exclusive Best-NGO-First Routing fields
    private String routingStage;
    private String assignedNgoId;
    private String recommendedNgoName;
    private Integer matchScore;
    private Timestamp routingStartedAt;
    private Timestamp routingExpiresAt;
    private List<String> rejectedNgoIds;
    private List<String> notifiedNgoIds;
    private String acceptedNgoId;
    private String claimedBy;
    private Timestamp createdAt;
    private Timestamp updatedAt;

    public Donation() {
        // Required empty constructor for Firestore deserialization with graceful fallbacks
        this.routingStage = "OPEN";
        this.recommendedNgoName = "All Eligible Partners";
        this.matchScore = 0;
        this.rejectedNgoIds = new ArrayList<>();
        this.notifiedNgoIds = new ArrayList<>();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title != null ? title : "Food Surplus Listing"; }
    public void setTitle(String title) { this.title = title; }

    public String getFoodType() { return foodType != null ? foodType : "prepared"; }
    public void setFoodType(String foodType) { this.foodType = foodType; }

    public String getQuantity() { return quantity != null ? quantity : "0"; }
    public void setQuantity(String quantity) { this.quantity = quantity; }

    public String getStatus() { return status != null ? status : "Pending"; }
    public void setStatus(String status) { this.status = status; }

    public String getDonorId() { return donorId; }
    public void setDonorId(String donorId) { this.donorId = donorId; }

    public String getDonorName() { return donorName; }
    public void setDonorName(String donorName) { this.donorName = donorName; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public String getRoutingStage() { return routingStage != null ? routingStage : "OPEN"; }
    public void setRoutingStage(String routingStage) { this.routingStage = routingStage; }

    public String getAssignedNgoId() { return assignedNgoId; }
    public void setAssignedNgoId(String assignedNgoId) { this.assignedNgoId = assignedNgoId; }

    public String getRecommendedNgoName() { return recommendedNgoName != null ? recommendedNgoName : "Verified Partner"; }
    public void setRecommendedNgoName(String recommendedNgoName) { this.recommendedNgoName = recommendedNgoName; }

    public Integer getMatchScore() { return matchScore != null ? matchScore : 0; }
    public void setMatchScore(Integer matchScore) { this.matchScore = matchScore; }

    public Timestamp getRoutingStartedAt() { return routingStartedAt; }
    public void setRoutingStartedAt(Timestamp routingStartedAt) { this.routingStartedAt = routingStartedAt; }

    public Timestamp getRoutingExpiresAt() { return routingExpiresAt; }
    public void setRoutingExpiresAt(Timestamp routingExpiresAt) { this.routingExpiresAt = routingExpiresAt; }

    public List<String> getRejectedNgoIds() { return rejectedNgoIds != null ? rejectedNgoIds : new ArrayList<>(); }
    public void setRejectedNgoIds(List<String> rejectedNgoIds) { this.rejectedNgoIds = rejectedNgoIds; }

    public List<String> getNotifiedNgoIds() { return notifiedNgoIds != null ? notifiedNgoIds : new ArrayList<>(); }
    public void setNotifiedNgoIds(List<String> notifiedNgoIds) { this.notifiedNgoIds = notifiedNgoIds; }

    public String getAcceptedNgoId() { return acceptedNgoId; }
    public void setAcceptedNgoId(String acceptedNgoId) { this.acceptedNgoId = acceptedNgoId; }

    public String getClaimedBy() { return claimedBy; }
    public void setClaimedBy(String claimedBy) { this.claimedBy = claimedBy; }

    public Timestamp getCreatedAt() { return createdAt; }
    public void setCreatedAt(Timestamp createdAt) { this.createdAt = createdAt; }

    public Timestamp getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Timestamp updatedAt) { this.updatedAt = updatedAt; }

    /**
     * Display helper for Android donor tracking UI matching Exclusive Routing specs.
     */
    public String getRoutingStatusLabel() {
        String normStatus = getStatus().toLowerCase();
        if ("claimed".equals(normStatus) || "accepted".equals(normStatus) || "completed".equals(normStatus)) {
            return "🟢 Matched with " + getRecommendedNgoName();
        }
        String stage = getRoutingStage().toUpperCase();
        if ("EXCLUSIVE".equals(stage)) {
            return "🎯 Exclusive to " + getRecommendedNgoName();
        } else {
            return "🔴 Open to all NGOs";
        }
    }
}
