package com.qeelson.quranvideostudio;

import android.content.Context;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Surface;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Compass heading from true north, with the sensor's own accuracy and the strength of the magnetic field. */
@CapacitorPlugin(name = "QiblaSensor")
public class QiblaSensor extends Plugin implements SensorEventListener {
  private SensorManager sensors;
  private boolean wanted;
  private float declination;
  private float expected;
  private float field;
  private int accuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH;
  private long sent;

  @PluginMethod
  public void start(PluginCall call) {
    Double lat = call.getDouble("lat"), lon = call.getDouble("lon");
    if (lat == null || lon == null) { call.reject("Location is needed."); return; }
    GeomagneticField earth = new GeomagneticField(lat.floatValue(), lon.floatValue(), 0f, System.currentTimeMillis());
    declination = earth.getDeclination();
    expected = earth.getFieldStrength() / 1000f;
    sensors = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
    if (sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) == null
        || sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) == null) { call.reject("This phone has no compass."); return; }
    wanted = true;
    listen();
    call.resolve(new JSObject().put("declination", declination));
  }

  @PluginMethod
  public void stop(PluginCall call) {
    wanted = false;
    if (sensors != null) sensors.unregisterListener(this);
    call.resolve();
  }

  private void listen() {
    sensors.unregisterListener(this);
    sensors.registerListener(this, sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR), SensorManager.SENSOR_DELAY_UI);
    sensors.registerListener(this, sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD), SensorManager.SENSOR_DELAY_UI);
  }

  @Override protected void handleOnPause() { if (sensors != null) sensors.unregisterListener(this); }
  @Override protected void handleOnResume() { if (wanted && sensors != null) listen(); }

  @Override
  public void onSensorChanged(SensorEvent event) {
    if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
      field = (float) Math.sqrt(event.values[0] * event.values[0] + event.values[1] * event.values[1] + event.values[2] * event.values[2]);
      accuracy = event.accuracy;
      return;
    }
    float[] matrix = new float[9], turned = new float[9], angles = new float[3];
    SensorManager.getRotationMatrixFromVector(matrix, event.values);
    int rotation = getActivity().getWindowManager().getDefaultDisplay().getRotation();
    int x = SensorManager.AXIS_X, y = SensorManager.AXIS_Y;
    if (rotation == Surface.ROTATION_90) { x = SensorManager.AXIS_Y; y = SensorManager.AXIS_MINUS_X; }
    else if (rotation == Surface.ROTATION_180) { x = SensorManager.AXIS_MINUS_X; y = SensorManager.AXIS_MINUS_Y; }
    else if (rotation == Surface.ROTATION_270) { x = SensorManager.AXIS_MINUS_Y; y = SensorManager.AXIS_X; }
    SensorManager.remapCoordinateSystem(matrix, x, y, turned);
    SensorManager.getOrientation(turned, angles);
    long now = System.currentTimeMillis();
    if (now - sent < 60) return;
    sent = now;
    notifyListeners("heading", new JSObject()
        .put("heading", (Math.toDegrees(angles[0]) + declination + 360) % 360)
        .put("pitch", Math.toDegrees(angles[1]))
        .put("roll", Math.toDegrees(angles[2]))
        .put("accuracy", accuracy)
        .put("disturbed", field > 0 && Math.abs(field - expected) > expected * 0.3f));
  }

  @Override public void onAccuracyChanged(Sensor sensor, int value) {
    if (sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) accuracy = value;
  }
}
