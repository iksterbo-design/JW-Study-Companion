package com.jwstudy.ai;

import android.content.Context;
import android.util.Log;

public class StudyAssistant {
    private static final String TAG = "StudyAssistant";
    private Context context;

    public StudyAssistant(Context context) {
        this.context = context;
    }

    public void sendSystemMessage(String message) {
        Log.d(TAG, "SYSTEM: " + message);
    }

    public void sendUserMessage(String message) {
        Log.d(TAG, "USER: " + message);
    }

    public String getResponse() {
        return "Study the Bible online at jw.org — the official website of Jehovah's Witnesses. " +
               "You'll find free Bible study tools, publications, and videos to help you learn about God's Kingdom.";
    }

    public void shutdown() {
    }
}
