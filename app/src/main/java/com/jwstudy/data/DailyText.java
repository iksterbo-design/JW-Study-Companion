package com.jwstudy.data;

public class DailyText {
    private String text;
    private String reference;
    private String title;
    private String sourceUrl;
    private String topic;

    public DailyText(String text, String reference, String title, String sourceUrl, String topic) {
        this.text = text;
        this.reference = reference;
        this.title = title;
        this.sourceUrl = sourceUrl;
        this.topic = topic;
    }

    public String getText() { return text; }
    public String getReference() { return reference; }
    public String getTitle() { return title; }
    public String getSourceUrl() { return sourceUrl; }
    public String getTopic() { return topic; }
}
