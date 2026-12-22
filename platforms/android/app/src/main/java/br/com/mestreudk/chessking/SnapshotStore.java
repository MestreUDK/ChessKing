package br.com.mestreudk.chessking;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Objects;

/** Atomic CAS snapshot of the existing Core JSON. Chunks avoid CursorWindow limits. */
final class SnapshotStore extends SQLiteOpenHelper {
    static final int MAX_BYTES = 32 * 1024 * 1024;
    private static final int CHUNK = 64 * 1024;
    SnapshotStore(Context context, String name) { super(context, name, null, 1); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE snapshot (part INTEGER PRIMARY KEY, bytes BLOB NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int from, int to) {
        throw new IllegalStateException("Versão do banco não suportada. Preserve os dados.");
    }
    private String read(SQLiteDatabase db) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int part = 0;
        try (Cursor rows = db.query("snapshot", new String[]{"part","bytes"}, null,null,null,null,"part ASC")) {
            while (rows.moveToNext()) {
                if (rows.getInt(0) != part++) throw new IllegalStateException("Snapshot incompleto");
                byte[] bytes = rows.getBlob(1);
                if (out.size() + bytes.length > MAX_BYTES) throw new IllegalStateException("Snapshot acima do limite");
                out.write(bytes, 0, bytes.length);
            }
        }
        return part == 0 ? null : new String(out.toByteArray(), StandardCharsets.UTF_8);
    }
    synchronized String readRaw() { return read(getReadableDatabase()); }
    synchronized boolean writeRaw(String raw, String expected) {
        if (raw == null || raw.isEmpty()) throw new IllegalArgumentException("Snapshot vazio");
        byte[] bytes = raw.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) throw new IllegalArgumentException("Snapshot acima de 32 MiB");
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            if (!Objects.equals(read(db), expected)) return false;
            if (raw.equals(expected)) { db.setTransactionSuccessful(); return true; }
            db.delete("snapshot", null, null);
            for (int offset=0, part=0; offset<bytes.length; offset+=CHUNK,part++) {
                ContentValues row = new ContentValues();
                row.put("part", part);
                row.put("bytes", Arrays.copyOfRange(bytes, offset, Math.min(bytes.length,offset+CHUNK)));
                db.insertOrThrow("snapshot",null,row);
            }
            db.setTransactionSuccessful();
            return true;
        } finally { db.endTransaction(); }
    }
}
