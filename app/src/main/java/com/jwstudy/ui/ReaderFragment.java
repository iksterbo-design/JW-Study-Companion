package com.jwstudy.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;
import androidx.fragment.app.Fragment;
import com.jwstudy.R;
import com.jwstudy.data.ScriptureOfTheDay;

public class ReaderFragment extends Fragment {
    private TextView txtArticleTitle;
    private TextView txtArticleDate;
    private TextView txtArticleContent;
    private Button btnReadOnWeb;

    @Override
    public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle savedInstanceState) {
        View view = inflater.inflate(R.layout.activity_reader, container, false);

        txtArticleTitle = view.findViewById(R.id.txtArticleTitle);
        txtArticleDate = view.findViewById(R.id.txtArticleDate);
        txtArticleContent = view.findViewById(R.id.txtArticleContent);
        txtArticleExcerpt = view.findViewById(R.id.txtArticleExcerpt);
        btnReadOnWeb = view.findViewById(R.id.btnReadOnWeb);

        showDailyContent();

        btnReadOnWeb.setOnClickListener(v -> {
            Toast.makeText(requireContext(), "Opening JW.org in browser...", Toast.LENGTH_SHORT).show();
        });

        return view;
    }

    private void showDailyContent() {
        ScriptureOfTheDay scripture = ScriptureOfTheDay.getDailyScripture();
        if (scripture != null) {
            txtArticleTitle.setText("★ Scripture of the Day");
            txtArticleDate.setText("Today: " + scripture.getReference());
            txtArticleContent.setText(scripture.getText());
            txtArticleExcerpt.setText("Topic: " + scripture.getTopic());
        } else {
            txtArticleTitle.setText("📚 JW Study Library");
            txtArticleContent.setText("Browse our library of Bible-based publications. Read, study, and learn.");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        showDailyContent();
    }
}
