package com.jwstudy;

import androidx.fragment.app.Fragment;
import androidx.fragment.app.FragmentActivity;
import androidx.viewpager2.adapter.FragmentStateAdapter;

public class ViewPagerAdapter extends FragmentStateAdapter {
    public ViewPagerAdapter(FragmentActivity activity) {
        super(activity);
    }

    @Override
    public Fragment createFragment(int position) {
        switch (position) {
            case 0: return new ReaderFragment();
            case 1: return new NotesFragment();
            case 2: return new ChatFragment();
            case 3: return new ScheduleFragment();
            default: return new ReaderFragment();
        }
    }

    @Override
    public int getCount() {
        return 4;
    }
}
