package com.jwstudy.data;

import java.util.ArrayList;
import java.util.List;

public class ScriptureOfTheDay {
    private static final List<ScriptureOfTheDay> SCRIPTURES = new ArrayList<>();

    static {
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Matthew 22:37",
            "Jesus said: Love Jehovah your God with all your heart, with all your soul, and with all your mind.",
            "Love God",
            "The greatest commandment."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Philippians 4:13",
            "I can do all things through the one who gives me power.",
            "Strength",
            "Enabling for all things through Christ."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Isaiah 41:10",
            "Do not fear, for I am with you; do not anxiously worry, for I am your God. I will strengthen you.",
            "God's Presence",
            "God's promise of strength to those who trust in Him."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "John 14:27",
            "Peace I leave with you; my own peace I give to you.",
            "Peace",
            "A special peace that the world cannot give or take away."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Romans 8:28",
            "We know that all things work together for good to them that love God.",
            "God's Purpose",
            "Sweeping promise for those who love God."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "1 John 4:8",
            "He is God is love.",
            "God's Nature",
            "The essence of God revealed through love."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Psalm 23:1",
            "Jehovah is mine Shepherd; I will certainly not continue to lack anything.",
            "God's Care",
            "Trusting Jehovah as your Shepherd."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Colossians 3:23",
            "What you are doing, do with full personal respect, as something done to Jehovah.",
            "Wholehearted Service",
            "Doing everything to Jehovah's approval."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "2 Thessalonians 3:3",
            "But the God of loyal love is faithful, and he will definitely strengthen you and keep you from the wicked one.",
            "Protection",
            "God's faithful protection from the wicked one."
        ));
        SCRIPTURES.add(new ScriptureOfTheDay(
            "Titus 2:7",
            "In all respects show yourself to be a model of fine conduct.",
            "Good Example",
            "Showing integrity in all things."
        ));
    }

    public static ScriptureOfTheDay getDailyScripture() {
        int index = (int) (System.currentTimeMillis() / (24 * 60 * 60 * 1000)) % SCRIPTURES.size();
        return SCRIPTURES.get(index);
    }

    public static List<ScriptureOfTheDay> getWeekScriptures() {
        List<ScriptureOfTheDay> week = new ArrayList<>();
        long start = System.currentTimeMillis() - (Long.MAX_VALUE / 2);
        for (int i = 0; i < 7; i++) {
            long adjusted = start + (i * 24 * 60 * 60 * 1000);
            int idx = (int) (adjusted / (24 * 60 * 60 * 1000)) % SCRIPTURES.size();
            week.add(SCRIPTURES.get(idx));
        }
        return week;
    }

    public static int getTotalCount() {
        return SCRIPTURES.size();
    }
}
