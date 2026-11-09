package com.jwstudy.ui;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import androidx.recyclerview.widget.RecyclerView;
import com.jwstudy.R;
import com.jwstudy.data.ScriptureOfTheDay;

import java.util.List;

public class ScheduleAdapter extends RecyclerView.Adapter<ScheduleAdapter.ScriptureViewHolder> {
    private List<ScriptureOfTheDay> scriptures;

    public ScheduleAdapter(List<ScriptureOfTheDay> scriptures) {
        this.scriptures = scriptures;
    }

    @Override
    public ScriptureViewHolder onCreateViewHolder(ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_scripture, parent, false);
        return new ScriptureViewHolder(view);
    }

    @Override
    public void onBindViewHolder(ScriptureViewHolder holder, int position) {
        holder.bind(scriptures.get(position));
    }

    @Override
    public int getItemCount() {
        return scriptures.size();
    }

    public class ScriptureViewHolder extends RecyclerView.ViewHolder {
        public TextView txtDate;
        public TextView txtReference;
        public TextView txtText;
        public TextView txtTopic;

        public ScriptureViewHolder(View itemView) {
            super(itemView);
            txtDate = itemView.findViewById(R.id.txtScriptureDate);
            txtReference = itemView.findViewById(R.id.txtScriptureReference);
            txtText = itemView.findViewById(R.id.txtScriptureText);
            txtTopic = itemView.findViewById(R.id.txtScriptureTopic);
        }

        public void bind(ScriptureOfTheDay scripture) {
            txtDate.setText("Day " + (getAdapterPosition() + 1));
            txtReference.setText(scripture.getReference());
            txtText.setText(scripture.getText());
            txtTopic.setText(scripture.getTopic());
        }
    }
}
