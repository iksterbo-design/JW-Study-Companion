package com.jwstudy.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.Toast;
import androidx.fragment.app.Fragment;
import com.jwstudy.R;

public class NotesFragment extends Fragment {
    private EditText inputNote;
    private Button btnSave;

    @Override
    public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle savedInstanceState) {
        View view = inflater.inflate(R.layout.activity_notes, container, false);

        inputNote = view.findViewById(R.id.inputNote);
        btnSave = view.findViewById(R.id.btnSave);

        btnSave.setOnClickListener(v -> {
            String note = inputNote.getText().toString().trim();
            if (!note.isEmpty()) {
                Toast.makeText(requireContext(), "Note saved!", Toast.LENGTH_SHORT).show();
                inputNote.setText("");
            }
        });

        return view;
    }
}
