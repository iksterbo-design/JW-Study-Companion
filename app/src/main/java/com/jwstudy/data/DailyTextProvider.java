package com.jwstudy.data;

import java.util.ArrayList;
import java.util.List;

public class DailyTextProvider {
    private static final List<DailyText> DAILY_TEXTS = new ArrayList<>();

    static {
        DAILY_TEXTS.add(new DailyText(
            "Love Jehovah your God with all your heart",
            "Matthew 22:37",
            "Loving God",
            "https://www.jw.org/en/bible-teachings/",
            "Love point"
        ));
        DAILY_TEXTS.add(new DailyText(
            "Speak up for those who cannot speak",
            "Proverbs 31:8",
            "Justice",
            "https://www.jw.org/en/publications/",
            "Practical application"
        ));
        DAILY_TEXTS.add(new DailyText(
            "Be completely happy",
            "Philippians 4:4",
            "Joy",
            "https://www.jw.org/en/bible-teachings/",
            "Encouragement"
        ));
        DAILY_TEXTS.add(new DailyText(
            "Put on the new personality",
            "Colossians 3:10",
            "Renewal",
            "https://www.jw.org/en/bible-teachings/",
            "Spiritual growth"
        ));
        DAILY_TEXTS.add(new DailyText(
            "Do not be anxious about anything",
            "Philippians 4:6",
            "Peace",
            "https://www.jw.org/en/bible-teachings/",
            "Daily peace"
        ));
    }

    public static DailyText getDailyText() {
        int index = (int) (System.currentTimeMillis() / (24 * 60 * 60 * 1000)) % DAILY_TEXTS.size();
        return DAILY_TEXTS.get(index);
    }

    public static List<DailyText> getWeekTexts() {
        List<DailyText> week = new ArrayList<>();
        long start = System.currentTimeMillis() - (Long.MAX_VALUE / 2);
        for (int i = 0; i < 7; i++) {
            long adjusted = start + (i * 24 * 60 * 60 * 1000);
            int idx = (int) (adjusted / (24 * 60 * 60 * 1000)) % DAILY_TEXTS.size();
            week.add(DAILY_TEXTS.get(idx));
        }
        return week;
    }

    public static int getTotalCount() {
        return DAILY_TEXTS.size();
    }
}
