package com.jwstudy.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.Toast;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import com.jwstudy.R;
import com.jwstudy.ai.StudyAssistant;

public class ChatFragment extends Fragment {
    private RecyclerView recyclerChat;
    private EditText inputPrompt;
    private Button btnSend;
    private StudyAssistant assistant;

    @Override
    public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle savedInstanceState) {
        View view = inflater.inflate(R.layout.activity_chat, container, false);

        recyclerChat = view.findViewById(R.id.recyclerChat);
        inputPrompt = view.findViewById(R.id.inputPrompt);
        btnSend = view.findViewById(R.id.btnSend);

        recyclerChat.setLayoutManager(new LinearLayoutManager(requireContext()));
        assistant = new StudyAssistant(requireContext());

        btnSend.setOnClickListener(v -> {
            String prompt = inputPrompt.getText().toString().trim();
            if (!prompt.isEmpty()) {
                sendMessage(prompt);
                inputPrompt.setText("");
            }
        });

        assistant.sendSystemMessage("You are a helpful Bible study assistant. Answer questions about the Bible, Jehovah's Witnesses, and JW.org teachings. Be respectful and accurate.");
        assistant.sendUserMessage("Tell me about the daily scripture of the day.");

        return view;
    }

    private void sendMessage(String prompt) {
        assistant.sendUserMessage(prompt);
        String response = assistant.getResponse();
        Toast.makeText(requireContext(), "Assistant: " + response, Toast.LENGTH_LONG).show();
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        assistant.shutdown();
    }
}
