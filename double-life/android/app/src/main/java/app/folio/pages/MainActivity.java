package app.folio.pages;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShellPlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().setBackgroundColor(Color.parseColor("#0B0A10"));
            bridge.getWebView().setOverScrollMode(android.view.View.OVER_SCROLL_NEVER);
        }
        // The page decides what "back" means. It asks the shell to leave when there is nothing left to close.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null) bridge.triggerDocumentJSEvent("shellback");
                else finish();
            }
        });
    }
}
