// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Modal, ActivityIndicator, Alert } from 'react-native';
// IMPORTAÇÃO CORRIGIDA: Usa a biblioteca lucide-react-native, que requer react-native-svg
// Certifique-se de ter instalado: npm install lucide-react-native react-native-svg
import { Plus, Edit, Trash2, Save, X, RotateCcw } from 'lucide-react-native';

// ==========================================================
// 1. CONFIGURAÇÃO DA API 
// ==========================================================
// SEU IP ESTÁ DEFINIDO AQUI. Se mudar de rede, atualize o IP.
// Certifique-se de que o backend Node.js está rodando na porta 3001
const BASE_URL = 'http://192.168.1.254:3001/items'; 

/**
 * Serviço que interage com o Backend via HTTP (Funções do CRUD).
 */
const apiService = {
  // READ (Buscar todos os itens - GET)
  readItems: async () => {
    const response = await fetch(BASE_URL);
    if (!response.ok) {
      throw new Error(`Falha ao buscar dados: ${response.statusText}`);
    }
    return response.json();
  },

  // CREATE (Criar um novo item - POST)
  createItem: async (newItem) => {
    const response = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: "Erro desconhecido" }));
      throw new Error(`Falha ao criar item: ${response.status} - ${errorData.error || response.statusText}`);
    }
    return response.json();
  },

  // UPDATE (Atualizar um item - PUT)
  updateItem: async (id, updatedFields) => {
    const response = await fetch(`${BASE_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedFields),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: "Erro desconhecido" }));
      throw new Error(`Falha ao atualizar item: ${response.status} - ${errorData.error || response.statusText}`);
    }
    return response.json();
  },

  // DELETE (Deletar um item - DELETE)
  deleteItem: async (id) => {
    const response = await fetch(`${BASE_URL}/${id}`, {
      method: 'DELETE',
    });
    // O backend retorna 204 (No Content) para sucesso na exclusão
    if (response.status !== 204) { 
      const errorData = await response.json().catch(() => ({ error: "Erro desconhecido" }));
      throw new Error(`Falha ao deletar item: ${response.status} - ${errorData.error || response.statusText}`);
    }
    return true;
  }
};


// ==========================================================
// 2. COMPONENTES DE UI (React Native)
// ==========================================================

// Componente de input reutilizável
const InputField = ({ label, name, value, onChange, type = 'text', placeholder }) => (
    <View style={styles.inputContainer}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
            keyboardType={type === 'number' ? 'numeric' : 'default'}
            value={value.toString()}
            onChangeText={(text) => onChange({ target: { name, value: text } })} // Simula o evento web
            placeholder={placeholder}
            style={styles.textInput}
        />
    </View>
);

// Modal para criar ou editar itens
const ItemModal = ({ itemToEdit, onClose, onSave }) => {
    const [formData, setFormData] = useState({
        name: itemToEdit ? itemToEdit.name : '',
        description: itemToEdit ? itemToEdit.description : '',
        price: itemToEdit ? itemToEdit.price.toFixed(2) : '', 
    });
    const [loading, setLoading] = useState(false);

    // Manipulador de mudança de texto para o React Native
    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            await onSave(itemToEdit ? itemToEdit.id : null, formData); 
            onClose();
        } catch (error) {
            console.error("Erro ao salvar o item:", error);
            Alert.alert("Erro ao salvar", `Falha ao salvar o item: ${error.message}`); 
        } finally {
            setLoading(false);
        }
    };

    const title = itemToEdit ? "Editar Item" : "Novo Item";
    const disabled = loading || !formData.name || !formData.description;

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={true}
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{title}</Text>
                        <Pressable onPress={onClose} style={styles.closeButton}>
                            <X size={24} color="#6B7280" />
                        </Pressable>
                    </View>
                    
                    <View>
                        <InputField 
                            label="Nome do Item"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="Ex: Teclado Mecânico"
                        />
                        <InputField 
                            label="Descrição"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="Breve descrição do produto"
                        />
                        <InputField 
                            label="Preço (R$)"
                            name="price"
                            type="number"
                            value={formData.price}
                            onChange={handleChange}
                            placeholder="0.00"
                        />

                        <View style={styles.modalActions}>
                            <Pressable 
                                onPress={onClose} 
                                style={[styles.cancelButton, loading && styles.disabledButton]}
                                disabled={loading}
                            >
                                <Text style={styles.cancelButtonText}>Cancelar</Text>
                            </Pressable>
                            <Pressable 
                                onPress={handleSubmit} 
                                style={[styles.saveButton, disabled && styles.disabledButton]}
                                disabled={disabled}
                            >
                                {loading ? (
                                    <>
                                        <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />
                                        <Text style={styles.saveButtonText}>Salvando...</Text>
                                    </>
                                ) : (
                                    <>
                                        <Save size={18} color="#fff" style={{ marginRight: 8 }} />
                                        <Text style={styles.saveButtonText}>Salvar</Text>
                                    </>
                                )}
                            </Pressable>
                        </View>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// Componente que exibe um item da lista
const ItemCard = ({ item, onEdit, onDelete }) => {
    // Formatação de moeda para o Brasil
    const formattedPrice = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(item.price);

    return (
        <View style={styles.card}>
            <View style={styles.cardContent}>
                <Text style={styles.cardName}>{item.name} <Text style={styles.cardId}>ID: {item.id}</Text></Text>
                <Text style={styles.cardDescription}>{item.description}</Text>
                <Text style={styles.cardPrice}>{formattedPrice}</Text>
            </View>
            <View style={styles.cardActions}>
                <Pressable 
                    onPress={() => onEdit(item)}
                    style={styles.editButton}
                    accessibilityLabel="Editar"
                >
                    <Edit size={18} color="#D97706" />
                </Pressable>
                <Pressable 
                    onPress={() => onDelete(item.id)}
                    style={styles.deleteButton}
                    accessibilityLabel="Deletar"
                >
                    <Trash2 size={18} color="#DC2626" />
                </Pressable>
            </View>
        </View>
    );
};

// ==========================================================
// 3. COMPONENTE PRINCIPAL (App)
// ==========================================================

export default function App() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // Estados do Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [itemToEdit, setItemToEdit] = useState(null);

    // READ: Função para carregar os dados
    const fetchItems = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await apiService.readItems();
            setItems(data);
        } catch (e) {
            console.error("Erro ao carregar itens:", e);
            // Mensagem de erro amigável, sugerindo a URL de backend
            setError(`Falha na comunicação com o servidor. Verifique se o backend Node.js está rodando em ${BASE_URL.replace('/items', '')}. Erro: ${e.message}`);
        } finally {
            setLoading(false);
        }
    }, []);

    // Carregar itens na montagem do componente
    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    // CREATE/UPDATE: Manipulador para salvar (novo ou edição)
    const handleSaveItem = async (id, formData) => {
        // Garante que o preço é um número float antes de enviar
        const dataToSend = {
            ...formData,
            price: parseFloat(formData.price.replace(',', '.'))
        };
        
        if (id) {
            await apiService.updateItem(id, dataToSend);
        } else {
            await apiService.createItem(dataToSend);
        }
        await fetchItems(); 
    };

    // DELETE: Manipulador para deletar
    const handleDeleteItem = async (id) => {
        Alert.alert(
            "Confirmar Exclusão",
            "Tem certeza que deseja deletar este item?",
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Deletar",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            // Otimismo: remove o item da UI imediatamente
                            setItems(prev => prev.filter(item => item.id !== id));
                            await apiService.deleteItem(id);
                        } catch (e) {
                            console.error("Erro ao deletar item:", e);
                            Alert.alert("Erro ao Deletar", `${e.message}. Recarregando lista.`);
                            await fetchItems(); 
                        }
                    }
                }
            ]
        );
    };

    // Abre o modal para criação
    const openCreateModal = () => {
        setItemToEdit(null);
        setIsModalOpen(true);
    };

    // Abre o modal para edição
    const openEditModal = (item) => {
        setItemToEdit(item);
        setIsModalOpen(true);
    };

    // Tela de Erro (mostrada se o backend não estiver acessível)
    if (error) {
        return (
            <View style={styles.errorContainer}>
                <Text style={styles.errorTextBold}>ERRO DE CONEXÃO:</Text>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable 
                    onPress={fetchItems}
                    style={styles.reloadButton}
                >
                    <RotateCcw size={18} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.reloadButtonText}>Tentar Recarregar</Text>
                </Pressable>
            </View>
        );
    }


    return (
        <View style={styles.appContainer}>
            {/* Cabeçalho Fixo */}
            <View style={styles.header}>
                <View style={styles.headerContent}>
                    <Text style={styles.headerTitle}>CRUD Produtos (Frontend Expo)</Text>
                    <Pressable 
                        onPress={openCreateModal}
                        style={styles.addButton}
                        accessibilityLabel="Adicionar Novo Item"
                    >
                        <Plus size={24} color="#4F46E5" />
                    </Pressable>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollViewContent}>
                
                {/* Indicador de Carregamento */}
                {loading && (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color="#4F46E5" />
                        <Text style={styles.loadingText}>Carregando Itens do Backend...</Text>
                    </View>
                )}

                {/* Mensagem de lista vazia */}
                {!loading && items.length === 0 && (
                    <View style={styles.emptyList}>
                        <Text style={styles.emptyListText}>Nenhum item cadastrado. Adicione um novo item usando a API!</Text>
                    </View>
                )}

                <View style={styles.listContainer}>
                    {/* READ: Listagem dos Itens */}
                    {items.map(item => (
                        <ItemCard 
                            key={item.id} 
                            item={item} 
                            onEdit={openEditModal} 
                            onDelete={handleDeleteItem} 
                        />
                    ))}
                </View>
                
            </ScrollView>

            {/* Modal para CREATE e UPDATE (Renderizado condicionalmente) */}
            {isModalOpen && (
                <ItemModal
                    itemToEdit={itemToEdit}
                    onClose={() => setIsModalOpen(false)}
                    onSave={handleSaveItem}
                />
            )}
            
            {/* Rodapé de Informação */}
            <View style={styles.footer}>
                <Text style={styles.footerText}>Este frontend se comunica com o servidor Express em http://192.168.1.254:3001.</Text>
            </View>
        </View>
    );
}

// ==========================================================
// 4. ESTILOS (React Native StyleSheet)
// ==========================================================

const styles = StyleSheet.create({
    // --- Geral ---
    appContainer: {
        flex: 1,
        backgroundColor: '#F9FAFB', // bg-gray-50
        paddingTop: 40, // Espaço para a barra de status
    },
    scrollViewContent: {
        padding: 16,
        paddingBottom: 80, // Espaço para o rodapé
        minHeight: '100%',
    },

    // --- Header ---
    header: {
        backgroundColor: '#4F46E5', // bg-indigo-600
        paddingHorizontal: 16,
        paddingVertical: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        maxWidth: 600,
        alignSelf: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#fff',
    },
    addButton: {
        padding: 10,
        backgroundColor: '#fff',
        borderRadius: 50,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.22,
        shadowRadius: 2.22,
        elevation: 3,
    },

    // --- Card de Item ---
    listContainer: {
        paddingTop: 8,
    },
    card: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
        elevation: 2,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#F3F4F6', // border-gray-100
    },
    cardContent: {
        flex: 1,
        minWidth: 0,
        marginRight: 16,
    },
    cardName: {
        fontSize: 18,
        fontWeight: '600', // font-semibold
        color: '#1F2937', // text-gray-800
        marginBottom: 2,
    },
    cardId: {
        fontSize: 12,
        color: '#6B7280', // text-gray-500
        marginLeft: 8,
    },
    cardDescription: {
        fontSize: 14,
        color: '#4B5563', // text-gray-600
        marginBottom: 4,
    },
    cardPrice: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#4F46E5', // text-indigo-600
    },
    cardActions: {
        flexDirection: 'row',
        marginLeft: 16,
    },
    editButton: {
        padding: 8,
        borderRadius: 50,
        backgroundColor: '#FEF3C7', // bg-yellow-100
        marginRight: 8,
    },
    deleteButton: {
        padding: 8,
        borderRadius: 50,
        backgroundColor: '#FEE2E2', // bg-red-100
    },

    // --- Input Field ---
    inputContainer: {
        marginBottom: 12,
    },
    label: {
        fontSize: 14,
        fontWeight: '500', // font-medium
        color: '#374151', // text-gray-700
        marginBottom: 4,
    },
    textInput: {
        borderWidth: 1,
        borderColor: '#D1D5DB', // border-gray-300
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 14,
        color: '#1F2937',
        backgroundColor: '#fff',
    },

    // --- Modal ---
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 12,
        width: '100%',
        maxWidth: 400,
        padding: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 4.65,
        elevation: 8,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
        paddingBottom: 8,
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1F2937',
    },
    closeButton: {
        padding: 4,
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: 24,
    },
    cancelButton: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: '#E5E7EB', // bg-gray-200
        borderRadius: 8,
        marginRight: 12,
    },
    cancelButtonText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#374151',
    },
    saveButton: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: '#4F46E5', // bg-indigo-600
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
    },
    saveButtonText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#fff',
    },
    disabledButton: {
        opacity: 0.5,
    },

    // --- Loading / Empty / Error ---
    loadingContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 32,
        marginTop: 24,
    },
    loadingText: {
        marginLeft: 12,
        fontSize: 18,
        color: '#4F46E5',
    },
    emptyList: {
        backgroundColor: '#fff',
        padding: 24,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 32,
    },
    emptyListText: {
        color: '#6B7280',
        fontSize: 16,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F9FAFB',
        padding: 16,
        textAlign: 'center',
    },
    errorTextBold: {
        color: '#DC2626', // text-red-600
        fontWeight: '600',
        fontSize: 20,
        marginBottom: 8,
        padding: 16,
        backgroundColor: '#FEE2E2', // bg-red-100
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#FCA5A5', // border-red-300
    },
    errorText: {
        color: '#DC2626',
        fontSize: 16,
        paddingHorizontal: 16,
    },
    reloadButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: '#4F46E5',
        borderRadius: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.22,
        shadowRadius: 2.22,
        elevation: 3,
        marginTop: 16,
    },
    reloadButtonText: {
        color: '#fff',
        fontWeight: '500',
    },

    // --- Footer ---
    footer: {
        padding: 16,
        alignItems: 'center',
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#F9FAFB',
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
    },
    footerText: {
        fontSize: 10,
        color: '#6B7280',
        textAlign: 'center',
    }
});