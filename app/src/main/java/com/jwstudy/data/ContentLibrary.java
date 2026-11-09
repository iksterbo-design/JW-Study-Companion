package com.jwstudy.data;

import java.util.Date;

public class ContentLibrary {
    private String id;
    private String title;
    private String url;
    private String category;
    private String description;
    private String excerpt;
    private Date publishedDate;
    private boolean isFeatured;
    private String thumbnailUrl;
    private String language;

    public ContentLibrary(String id, String title, String url, String category, String description, String excerpt) {
        this.id = id;
        this.title = title;
        this.url = url;
        this.category = category;
        this.description = description;
        this.excerpt = excerpt;
        this.publishedDate = new Date();
        this.isFeatured = false;
        this.language = "en";
    }

    public String getId() { return id; }
    public String getTitle() { return title; }
    public String getUrl() { return url; }
    public String getCategory() { return category; }
    public String getDescription() { return description; }
    public String getExcerpt() { return excerpt; }
    public Date getPublishedDate() { return publishedDate; }
    public boolean isFeatured() { return isFeatured; }
    public String getThumbnailUrl() { return thumbnailUrl; }
    public String getLanguage() { return language; }

    public void setFeatured(boolean featured) { isFeatured = featured; }
}
