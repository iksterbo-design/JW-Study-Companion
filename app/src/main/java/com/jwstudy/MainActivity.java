package com.jwstudy;

import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;
import androidx.viewpager2.widget.ViewPager2;
import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.google.android.material.navigation.NavigationBarView;

public class MainActivity extends AppCompatActivity {
    private ViewPager2 viewPager;
    private BottomNavigationView bottomNav;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        viewPager = findViewById(R.id.viewPager);
        bottomNav = findViewById(R.id.bottomNav);

        ViewPagerAdapter adapter = new ViewPagerAdapter(this);
        viewPager.setAdapter(adapter);

        bottomNav.setOnItemSelectedListener(item -> {
            int itemId = item.getItemId();
            if (itemId == R.id.nav_reader) {
                viewPager.setCurrentItem(0, false);
                return true;
            } else if (itemId == R.id.nav_chat) {
                viewPager.setCurrentItem(2, false);
                return true;
            } else if (itemId == R.id.nav_notes) {
                viewPager.setCurrentItem(1, false);
                return true;
            } else if (itemId == R.id.nav_schedule) {
                viewPager.setCurrentItem(3, false);
                return true;
            }
            return false;
        });

        ContentLoader.load(this);
        DailyTextProvider.load(this);
        ScriptureOfTheDay.load(this);
    }
}
