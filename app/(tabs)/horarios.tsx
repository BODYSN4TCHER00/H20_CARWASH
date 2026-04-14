import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus, Trash2, Clock } from 'lucide-react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { MQTT_ENDPOINTS, Schedule } from '@/types/mqtt';
import { mqttService } from '@/services/mqttService';
import React from 'react';

export default function HorariosScreen() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [newHour, setNewHour] = useState(new Date());
  const [showAddForm, setShowAddForm] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  useEffect(() => {
    mqttService.connect().catch(() => {});

    const unsubscribe = mqttService.onScheduleList((payload) => {
      if (payload && payload.schedules) {
        setSchedules(payload.schedules);
        setLastUpdated(new Date());
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const formatTime = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const handleTimeChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    setShowTimePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setNewHour(selectedDate);
    }
  };

  const handleAddSchedule = () => {
    const formattedTime = formatTime(newHour);

    const newSchedule: Schedule = {
      id: `schedule_${Date.now()}`, // Generar un ID único
      hour: formattedTime,
      enabled: true,
    };

    mqttService.publish(MQTT_ENDPOINTS.SCHEDULE_SET, {
      action: 'add',
      schedule: newSchedule,
      timestamp: Date.now(),
    });

    setNewHour(new Date());
    setShowAddForm(false);
    Alert.alert('Éxito', `Horario ${formattedTime} agregado correctamente`);
  };

  const handleDeleteSchedule = (id: string) => {
    Alert.alert(
      'Confirmar eliminación',
      '¿Estás seguro de eliminar este horario?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            const schedule = schedules.find((item) => item.id === id);

            mqttService.publish(MQTT_ENDPOINTS.SCHEDULE_SET, {
              action: 'delete',
              schedule: {
                id,
                hour: schedule?.hour ?? '00:00',
                enabled: false,
              },
              timestamp: Date.now(),
            });

            setSchedules((prevSchedules) =>
              prevSchedules.filter((schedule) => schedule.id !== id)
            );

            Alert.alert('Éxito', 'Horario eliminado correctamente.');
          },
        },
      ]
    );
  };

  const handleToggleSchedule = (id: string) => {
    const schedule = schedules.find((s) => s.id === id);
    if (schedule) {
      const updatedSchedule = { ...schedule, enabled: !schedule.enabled };
      mqttService.publish(MQTT_ENDPOINTS.SCHEDULE_SET, {
        action: 'update',
        schedule: updatedSchedule,
        timestamp: Date.now(),
      });
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#FEF3C7', '#FFFFFF']} style={styles.gradient}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.title}>H2O AUTOLAVADO</Text>
            <Text style={styles.subtitle}>Programación</Text>
          </View>

          <View style={styles.infoCard}>
            <Clock size={24} color="#F59E0B" strokeWidth={2} />
            <Text style={styles.infoText}>
              Configura los horarios automáticos de lavado de la cisterna
            </Text>
          </View>

          {schedules.length === 0 ? (
            <View style={styles.emptyState}>
              <Clock size={48} color="#CBD5E1" strokeWidth={2} />
              <Text style={styles.emptyText}>No hay horarios configurados</Text>
              <Text style={styles.emptySubtext}>
                Agrega un nuevo horario para comenzar
              </Text>
            </View>
          ) : (
            <View style={styles.schedulesList}>
              {schedules.map((schedule) => (
                <View key={schedule.id} style={styles.scheduleCard}>
                  <View style={styles.scheduleInfo}>
                    <View style={styles.scheduleIconContainer}>
                      <Clock size={24} color="#0EA5E9" strokeWidth={2} />
                    </View>
                    <View style={styles.scheduleDetails}>
                      <Text style={styles.scheduleTime}>{schedule.hour}</Text>
                      <Text style={styles.scheduleLabel}>Hora de Lavado</Text>
                    </View>
                  </View>
                  <View style={styles.scheduleActions}>
                    <Switch
                      value={schedule.enabled}
                      onValueChange={() => handleToggleSchedule(schedule.id)}
                      trackColor={{ false: '#E2E8F0', true: '#86EFAC' }}
                      thumbColor={schedule.enabled ? '#10B981' : '#CBD5E1'}
                    />
                    <TouchableOpacity
                      onPress={() => handleDeleteSchedule(schedule.id)}
                      style={styles.deleteButton}>
                      <Trash2 size={20} color="#EF4444" strokeWidth={2} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          {!showAddForm ? (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowAddForm(true)}>
              <Plus size={24} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.addButtonText}>Agregar Horario</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.addForm}>
              <Text style={styles.formTitle}>Nuevo Horario</Text>

              <TouchableOpacity
                style={styles.input}
                onPress={() => setShowTimePicker(true)}>
                <Text style={styles.timePickerText}>{formatTime(newHour)}</Text>
              </TouchableOpacity>

              {showTimePicker && (
                <DateTimePicker
                  testID="timePicker"
                  value={newHour}
                  mode="time"
                  is24Hour={true}
                  display="spinner"
                  onChange={handleTimeChange}
                />
              )}

              <View style={styles.formButtons}>
                <TouchableOpacity
                  style={[styles.formButton, styles.cancelButton]}
                  onPress={() => {
                    setShowAddForm(false);
                    setNewHour(new Date());
                  }}>
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.formButton, styles.saveButton]}
                  onPress={handleAddSchedule}>
                  <Text style={styles.saveButtonText}>Guardar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>
               {new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true })}
            </Text>
          </View>
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0EA5E9',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
  },
  infoCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
  schedulesList: {
    gap: 12,
    marginBottom: 20,
  },
  scheduleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  scheduleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scheduleIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleDetails: {
    gap: 4,
  },
  scheduleTime: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  scheduleLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  scheduleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  deleteButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    backgroundColor: '#0EA5E9',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addForm: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
    justifyContent: 'center',
  },
  timePickerText: {
    fontSize: 16,
    color: '#0F172A',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  formButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  formButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F1F5F9',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
  },
  saveButton: {
    backgroundColor: '#0EA5E9',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 20,
  },
  footerText: {
    fontSize: 12,
    color: '#94A3B8',
  },
});
