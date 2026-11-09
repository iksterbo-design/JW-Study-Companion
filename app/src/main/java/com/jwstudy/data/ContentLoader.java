package com.jwstudy.data;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class ContentLoader {
    private static final List<ContentLibrary> CONTENT_LIBRARY = new ArrayList<>();

    static {
        CONTENT_LIBRARY.add(new ContentLibrary(
            "wts-sept-2026",
            "THE WATCHTOWER—STUDY EDITION September 2026",
            "https://www.jw.org/en/publications/",
            "Watchtower",
            "Latest study edition with Bible-based articles",
            "The September 2026 study edition with timely topics for Christian living."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "wts-jan-2027",
            "THE WATCHTOWER—STUDY EDITION January 2027",
            "https://www.jw.org/en/publications/",
            "Watchtower",
            "Upcoming monthly study edition",
            "The January 2027 study edition for spiritual growth."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "loneliness-2026",
            "What You Can Do About Loneliness",
            "https://www.jw.org/en/publications/",
            "Awake!",
            "Practical advice for overcoming loneliness",
            "How to combat loneliness through faith and community."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "enjoy-life-forever",
            "Enjoy Life Forever!—Introductory Bible Lessons",
            "https://www.jw.org/en/publications/",
            "Bible Lessons",
            "Introductory Bible course for new learners",
            "Simple, clear lessons for anyone wanting to learn about the Bible."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "scriptures-for-living",
            "Scriptures for Christian Living",
            "https://www.jw.org/en/publications/",
            "Scriptures",
            "Practical Bible applications.",
            "Daily Bible verses and applications for Christian living."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "examining-scriptures-2026",
            "Examining the Scriptures Daily—2026",
            "https://www.jw.org/en/publications/",
            "Daily Study",
            "Daily Bible reading program",
            "A year-long daily Bible reading schedule with commentary."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "circuit-assembly-2026",
            "2026-2027 Circuit Assembly Program",
            "https://www.jw.org/en/publications/",
            "Assembly Program",
            "Guidelines for circuit assemblies",
            "Program guides for circuit overseers and assemblies."
        ));

        CONTENT_LIBRARY.add(new ContentLibrary(
            "bible-teachings",
            "Bible Teachings & Bible Study Topics",
            "https://www.jw.org/en/bible-teachings/",
            "Bible Teachings",
            "Why trust the Bible and how it helps today",
            "Answers to life's most difficult questions from the Bible."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "bible-giving",
            "What Does the Bible Say About Giving?",
            "https://www.jw.org/en/bible-teachings/",
            "Money & Giving",
            "Biblical principles of giving",
            "What kind of giving is pleasing to God — sacrificial or showy?"
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "peace-happiness",
            "How Can the Bible Help You? — Peace and Happiness",
            "https://www.jw.org/en/bible-teachings/",
            "Life Issues",
            "Bible guidance for daily pressures",
            "Bible helps for daily pressures, emotional distress, and finding purpose."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "faith-god",
            "Faith in God",
            "https://www.jw.org/en/bible-teachings/",
            "Faith",
            "Stable hope for the future",
            "How faith gives stability and reliable hope."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "marriage-family",
            "How the Bible Helps Marriage and Family",
            "https://www.jw.org/en/bible-teachings/",
            "Marriage",
            "Practical marriage advice",
            "Strengthening family relationships with Bible principles."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "help-teens",
            "Bible Help for Teens and Young Adults",
            "https://www.jw.org/en/bible-teachings/",
            "Youth",
            "Guidance for young people",
            "Bible helps for teenagers facing life's challenges."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "videos-children",
            "Videos and Activities for Children",
            "https://www.jw.org/en/bible-teachings/",
            "Children",
            "Bible-based videos for kids",
            "Fun learning activities teaching spiritual values to children."
        ));
        CONTENT_LIBRARY.add(new ContentLibrary(
            "who-we-are",
            "Who Are We? — Jehovah's Witnesses",
            "https://www.jw.org/en/jehovahs-witnesses/who-are-we/",
            "About Us",
            "Our beliefs and identity",
            "We are united by common goals: honoring Jehovah and helping others learn about God's Kingdom."
        ));
    }

    public static List<ContentLibrary> getLibrary() {
        return Collections.unmodifiableList(CONTENT_LIBRARY);
    }

    public static List<ContentLibrary> getFeatured() {
        List<ContentLibrary> featured = new ArrayList<>();
        for (ContentLibrary item : CONTENT_LIBRARY) {
            if (item.isFeatured()) {
                featured.add(item);
            }
        }
        return Collections.unmodifiableList(featured);
    }

    public static List<ContentLibrary> getByCategory(String category) {
        List<ContentLibrary> result = new ArrayList<>();
        for (ContentLibrary item : CONTENT_LIBRARY) {
            if (item.getCategory().equalsIgnoreCase(category)) {
                result.add(item);
            }
        }
        return Collections.unmodifiableList(result);
    }

    public static ContentLibrary getById(String id) {
        for (ContentLibrary item : CONTENT_LIBRARY) {
            if (item.getId().equals(id)) {
                return item;
            }
        }
        return null;
    }

    public static int getTotalCount() {
        return CONTENT_LIBRARY.size();
    }
}
