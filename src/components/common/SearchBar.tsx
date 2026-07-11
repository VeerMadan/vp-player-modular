import React, { memo } from 'react';
import { TextInput, TouchableOpacity, View } from 'react-native';
import { Search, X } from 'lucide-react-native';

type SearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
};

const SearchBarComponent = ({ value, onChangeText, placeholder }: SearchBarProps) => {
  return (
    <View style={styles.searchBar}>
      <Search color="rgba(255,255,255,0.3)" size={18} />

      <TextInput
        style={styles.searchInput}
        placeholder={placeholder}
        placeholderTextColor="rgba(255,255,255,0.3)"
        value={value}
        onChangeText={onChangeText}
      />

      {value.length > 0 && (
        <TouchableOpacity
          onPress={() => onChangeText('')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <View style={styles.searchClearBtn}>
            <X color="rgba(255,255,255,0.5)" size={14} />
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
};

export const SearchBar = memo(SearchBarComponent);

const styles = {
  searchBar: {
    flexDirection: 'row' as const,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginHorizontal: 20,
    marginBottom: 14,
    borderRadius: 14,
    alignItems: 'center' as const,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    paddingVertical: 0,
    marginLeft: 10,
  },
  searchClearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
};