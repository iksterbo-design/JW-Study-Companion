package com.jwstudy.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.TextView;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import com.jwstudy.R;
import com.jwstudy.data.ScriptureOfTheDay;

public class ScheduleFragment extends Fragment {
    private TextView txtScheduleTitle;
    private Button btnGenerate;
    private RecyclerView recyclerSchedule;

    @Override
    public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle savedInstanceState) {
        View view = inflater.inflate(R.layout.activity_schedule, container, false);

        txtScheduleTitle = view.findViewById(R.id.txtScheduleTitle);
        btnGenerate = view.findViewById(R.id.btnGenerate);
        recyclerSchedule = view.findViewById(R.id.recyclerSchedule);

        btnGenerate.setOnClickListener(v -> {
            ScriptureOfTheDay[] week = ScriptureOfTheDay.getWeekScriptures();
            ScheduleAdapter adapter = new ScheduleAdapter(week);
            recyclerSchedule.setLayoutManager(new LinearLayoutManager(requireContext()));
            recyclerSchedule.setAdapter(adapter);
        });

        return view;
    }
}
